package common

// SiteName is the name of this site until an administrator sets another one.
// It is not the name of the project the site runs on: that is new-api, and its
// name and attribution stay as they are.
const SiteName = "BearRouter"

func init() {
	SystemName = SiteName
}
