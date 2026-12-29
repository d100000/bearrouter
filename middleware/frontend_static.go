package middleware

import (
	"bytes"
	"compress/gzip"
	"errors"
	"io"
	"mime"
	"net/http"
	"path"
	"strconv"
	"strings"
	"sync"

	"github.com/andybalholm/brotli"
	ginGzip "github.com/gin-contrib/gzip"
	"github.com/gin-contrib/static"
	"github.com/gin-gonic/gin"
)

// precompressedFile is one frontend build file in one content encoding.
type precompressedFile struct {
	once        sync.Once
	body        []byte
	contentType string
	err         error
}

// brotliThoroughLimit is the size up to which a build file gets the densest
// Brotli encoding, which takes about a second per megabyte, once. Larger files
// get a quick one, still smaller than gzip.
const brotliThoroughLimit = 1 << 20

// frontendEncoding picks the content encoding for a client: Brotli, about a
// sixth smaller than gzip on scripts, where the client takes it, then gzip.
func frontendEncoding(acceptEncoding string) string {
	gzipAccepted := false
	for _, part := range strings.Split(acceptEncoding, ",") {
		name, params, _ := strings.Cut(strings.TrimSpace(part), ";")
		if strings.ReplaceAll(params, " ", "") == "q=0" {
			continue
		}
		switch strings.TrimSpace(name) {
		case "br":
			return "br"
		case "gzip":
			gzipAccepted = true
		}
	}
	if gzipAccepted {
		return "gzip"
	}
	return ""
}

func compressFrontendFile(encoding string, raw []byte) ([]byte, error) {
	var compressed bytes.Buffer
	var writer io.WriteCloser
	switch {
	case encoding != "br":
		writer = gzip.NewWriter(&compressed)
	case len(raw) <= brotliThoroughLimit:
		writer = brotli.NewWriterLevel(&compressed, brotli.BestCompression)
	default:
		writer = brotli.NewWriterLevel(&compressed, brotli.DefaultCompression)
	}
	if _, err := writer.Write(raw); err != nil {
		return nil, err
	}
	if err := writer.Close(); err != nil {
		return nil, err
	}
	return bytes.Clone(compressed.Bytes()), nil
}

// ServeFrontendFiles serves files from the embedded frontend build. The build
// never changes while the process runs, so each file is compressed once per
// content encoding (Brotli, gzip) and the bytes are reused, instead of
// recompressing multi-megabyte chunks on every request. The cache holds at
// most one entry per build file and encoding. Clients that take neither
// encoding, the image types the gzip middleware skips, directories, and the
// index.html redirect keep using http.FileServer.
func ServeFrontendFiles(frontendFS static.ServeFileSystem) gin.HandlerFunc {
	fileServer := http.FileServer(frontendFS)
	var cache sync.Map // encoding and URL path -> *precompressedFile
	return func(c *gin.Context) {
		urlPath := c.Request.URL.Path
		if !frontendFS.Exists("/", urlPath) {
			return
		}
		c.Abort()
		encoding := frontendEncoding(c.GetHeader("Accept-Encoding"))
		if encoding == "" ||
			ginGzip.DefaultExcludedExtentions.Contains(path.Ext(urlPath)) ||
			strings.HasSuffix(urlPath, "/index.html") {
			fileServer.ServeHTTP(c.Writer, c.Request)
			return
		}

		key := encoding + " " + urlPath
		value, ok := cache.Load(key)
		if !ok {
			value, _ = cache.LoadOrStore(key, &precompressedFile{})
		}
		file := value.(*precompressedFile)
		file.once.Do(func() {
			f, err := frontendFS.Open(urlPath)
			if err != nil {
				file.err = err
				return
			}
			defer f.Close()
			info, err := f.Stat()
			if err != nil {
				file.err = err
				return
			}
			if info.IsDir() {
				file.err = errors.New("directory")
				return
			}
			raw, err := io.ReadAll(f)
			if err != nil {
				file.err = err
				return
			}
			body, err := compressFrontendFile(encoding, raw)
			if err != nil {
				file.err = err
				return
			}
			// Match http.FileServer: extension first, then content sniffing.
			file.contentType = mime.TypeByExtension(path.Ext(urlPath))
			if file.contentType == "" {
				file.contentType = http.DetectContentType(raw)
			}
			file.body = body
		})
		if file.err != nil {
			fileServer.ServeHTTP(c.Writer, c.Request)
			return
		}

		// Range requests get the whole body; a server may ignore Range.
		header := c.Writer.Header()
		header.Set("Content-Encoding", encoding)
		header.Set("Vary", "Accept-Encoding")
		header.Set("Content-Type", file.contentType)
		header.Set("Content-Length", strconv.Itoa(len(file.body)))
		c.Writer.WriteHeader(http.StatusOK)
		if c.Request.Method != http.MethodHead {
			_, _ = c.Writer.Write(file.body)
		}
	}
}
