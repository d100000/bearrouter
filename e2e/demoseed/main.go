// Command demoseed fills a new SQLite database with invented data, so that
// every page of the site has something to show, and can stand in for the
// upstream provider. It never touches an existing database.
//
//	go run ./e2e/demoseed -db data/demo/cubrouter.db
//	go run ./e2e/demoseed -mock 127.0.0.1:3402
//
// The accounts and their passwords are in accounts.json. They are for local
// demonstrations only; never load this data into a site others can reach.
package main

import (
	_ "embed"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
)

//go:embed accounts.json
var accountsJSON []byte

//go:embed models.json
var modelsJSON []byte

func main() {
	database := flag.String("db", "", "path of the SQLite database to create")
	upstream := flag.String("upstream", "http://127.0.0.1:3402", "address the demo channels call")
	mock := flag.String("mock", "", "serve the demo upstream on this address instead")
	flag.Parse()

	if *mock != "" {
		log.Fatal(serveMock(*mock))
	}
	if *database == "" {
		log.Fatal("-db is required")
	}
	if strings.ContainsAny(*database, "?#") || strings.HasPrefix(*database, "file:") {
		log.Fatal("-db takes a plain file path")
	}
	if _, err := os.Stat(*database); !errors.Is(err, os.ErrNotExist) {
		log.Fatalf("%s already exists; choose a new file", *database)
	}
	if err := os.MkdirAll(filepath.Dir(*database), 0o755); err != nil {
		log.Fatal(err)
	}
	for _, name := range []string{"SQL_DSN", "LOG_SQL_DSN", "REDIS_CONN_STRING"} {
		if os.Getenv(name) != "" {
			log.Fatalf("unset %s: the demo data only goes into a new SQLite file", name)
		}
	}
	if err := openDatabase(*database); err != nil {
		log.Fatal(err)
	}
	started := time.Now()
	seed := newSeed(*upstream)
	if err := seed.run(); err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Demo data written to %s in %s: %d users, %d requests\n", *database, time.Since(started).Round(time.Second), len(seed.people), seed.requests)
}

func openDatabase(path string) error {
	common.InitEnv()
	common.SQLitePath = path + "?_busy_timeout=30000"
	common.IsMasterNode = true
	ratio_setting.InitRatioSettings()
	if err := model.InitDB(); err != nil {
		return err
	}
	model.CheckSetup()
	model.InitOptionMap()
	if err := model.InitLogDB(); err != nil {
		return err
	}
	if err := common.InitRedisClient(); err != nil {
		return err
	}
	service.InitHttpClient()
	return nil
}
