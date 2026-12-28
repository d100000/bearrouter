package common

import (
	"fmt"
	"html"
	"net/url"
	"regexp"
	"strings"
)

// Mail filters and mail apps are strict, so an email is one table with inline
// styles: no web fonts, scripts, forms or background images, and at most one
// picture, which comes from the site itself.

var (
	emailLinkPattern  = regexp.MustCompile(`(?s)<a [^>]*href=["']([^"']*)["'][^>]*>(.*?)</a>`)
	emailBreakPattern = regexp.MustCompile(`<br\s*/?>`)
	emailTagPattern   = regexp.MustCompile(`<[^>]*>`)
)

// EmailCode is the paragraph that shows a verification code.
func EmailCode(code string) string {
	return `<p style="margin:24px 0;font-family:Menlo,Consolas,monospace;font-size:32px;line-height:1.2;letter-spacing:4px"><strong>` +
		html.EscapeString(code) + `</strong></p>`
}

// EmailButton is the main action of an email. Use at most one per email.
func EmailButton(label, link string) string {
	return fmt.Sprintf(`<p style="margin:24px 0"><a style="display:inline-block;padding:12px 24px;border-radius:24px;background-color:#8052ff;color:#ffffff;font-weight:600;text-decoration:none" href="%s">%s</a></p>`,
		html.EscapeString(link), html.EscapeString(label))
}

// renderEmail puts content, an HTML fragment, into the branded layout under
// the subject as its heading, and also returns the email as plain text.
func renderEmail(systemName, serverAddress, subject, content string) (htmlBody, textBody string) {
	name := html.EscapeString(systemName)
	brand := fmt.Sprintf(`<strong style="font-size:20px">%s</strong>`, name)
	footer, textFooter := name, systemName
	if site, err := url.Parse(strings.TrimRight(serverAddress, "/")); err == nil && site.Scheme == "https" && site.Host != "" {
		address := html.EscapeString(site.String())
		// The wordmark is a drawing of the default name. A mail app that blocks
		// pictures shows the name instead.
		if systemName == SiteName {
			brand = fmt.Sprintf(`<img src="%s/brand/logo-on-dark.png" width="132" height="28" alt="%s" style="display:block;border:0;color:#ffffff;font-size:20px;font-weight:700">`, address, name)
		}
		footer += fmt.Sprintf(` · <a style="color:#ffffff;text-decoration:none" href="%s">%s</a>`, address, html.EscapeString(site.Host))
		textFooter += " · " + site.String()
	}
	// The default blue of a link cannot be read on black.
	styled := strings.ReplaceAll(content, "<a href=", `<a style="color:#ffb829" href=`)
	htmlBody = fmt.Sprintf(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>%[1]s</title>
</head>
<body style="margin:0;padding:0;background-color:#000000">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background-color:#000000">
<tr><td align="center" style="padding:36px 24px">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px">
<tr><td align="left" style="padding-bottom:36px;color:#ffffff;font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif">%[2]s</td></tr>
<tr><td align="left" style="color:#ffffff;font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif;font-size:16px;line-height:1.7;word-break:break-word">
<h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;font-weight:700">%[1]s</h1>
%[3]s
</td></tr>
<tr><td align="left" style="padding-top:36px;color:#ffffff;font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif;font-size:12px;line-height:1.5">%[4]s</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`, html.EscapeString(subject), brand, styled, footer)

	text := emailLinkPattern.ReplaceAllStringFunc(content, func(link string) string {
		match := emailLinkPattern.FindStringSubmatch(link)
		if match[1] == match[2] {
			return match[1]
		}
		return match[2] + ": " + match[1]
	})
	text = emailBreakPattern.ReplaceAllString(text, "\n")
	text = strings.ReplaceAll(text, "</p>", "\n\n")
	text = html.UnescapeString(emailTagPattern.ReplaceAllString(text, ""))
	return htmlBody, subject + "\n\n" + strings.TrimSpace(text) + "\n\n" + textFooter + "\n"
}
