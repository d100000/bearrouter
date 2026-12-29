package router

import (
	"bytes"
	"embed"
	"html"
	"net/http"
	"regexp"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
)

// WebAssets holds the embedded dashboard frontend assets.
type WebAssets struct {
	BuildFS   embed.FS
	IndexPage []byte
}

var pageTitle = regexp.MustCompile(`(<title>|<meta name="title" content=")[^<"]*`)

// sitePage is the page as this site sends it. Its title is the name of the
// site, for the time before the scripts run and for readers that run none.
// Its head also says what the scripts would otherwise have to ask for before
// they can draw the first screen: that the site is set up, and that its home
// page is the standard one. A state that the head leaves out is asked for as
// before. A logo of the site's own is named too, for the cover that the page
// shows while its scripts load.
func sitePage(page []byte) []byte {
	common.OptionMapRWMutex.RLock()
	name := html.EscapeString(strings.TrimSpace(common.SystemName))
	standardHome := common.OptionMap["HomePageContent"] == ""
	logo := html.EscapeString(strings.TrimSpace(common.Logo))
	common.OptionMapRWMutex.RUnlock()
	if name != "" {
		page = pageTitle.ReplaceAll(page, []byte("${1}"+strings.ReplaceAll(name, "$", "$$")))
	}
	var state strings.Builder
	if constant.Setup {
		state.WriteString(`<meta name="site-setup" content="done" />`)
	}
	if standardHome {
		state.WriteString(`<meta name="site-home" content="standard" />`)
	}
	if logo != "" {
		state.WriteString(`<meta name="site-logo" content="` + logo + `" />`)
	}
	if state.Len() == 0 {
		return page
	}
	state.WriteString("</head>")
	return bytes.Replace(page, []byte("</head>"), []byte(state.String()), 1)
}

func SetWebRouter(router *gin.Engine, assets WebAssets, pluginDispatcher gin.HandlerFunc) {
	frontendFS := common.EmbedFolder(assets.BuildFS, "web/dist")
	compress := gzip.Gzip(gzip.DefaultCompression)

	router.NoRoute(
		pluginDispatcher,
		middleware.RouteTag("web"),
		func(c *gin.Context) {
			// ServeFrontendFiles sends build files already compressed.
			if !frontendFS.Exists("/", c.Request.URL.Path) {
				compress(c)
			}
		},
		middleware.AccessTokenAudit(),
		middleware.GlobalWebRateLimit(frontendFS),
		middleware.Cache(),
		middleware.ServeFrontendFiles(frontendFS),
		func(c *gin.Context) {
			if strings.HasPrefix(c.Request.RequestURI, "/v1") || strings.HasPrefix(c.Request.RequestURI, "/api") || strings.HasPrefix(c.Request.RequestURI, "/assets") {
				controller.RelayNotFound(c)
				return
			}
			c.Header("Cache-Control", "no-cache")
			c.Data(http.StatusOK, "text/html; charset=utf-8", sitePage(assets.IndexPage))
		},
	)
}
