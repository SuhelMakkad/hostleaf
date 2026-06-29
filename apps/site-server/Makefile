# site-server (Go) tooling: formatting, linting, testing, and running.
# Mirrors the platform's Go conventions using Go-native tools only — no extra
# module dependencies leak into the service's go.mod.

GOLANGCI_VERSION := v2.5.0
BIN_DIR := $(CURDIR)/bin
GOLANGCI := $(BIN_DIR)/golangci-lint
PKG := ./cmd/site-server

.PHONY: help
help: ## Display this help.
	@awk 'BEGIN {FS = ":.*##"; printf "Usage:\n  make \033[36m<target>\033[0m\n"} /^[a-zA-Z_0-9-]+:.*?##/ { printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

.PHONY: check
check: fmt-check vet lint test ## Run the full suite (format check, vet, lint, test) — use in CI.

.PHONY: run
run: ## Run the server locally (expects env to be set, e.g. via `pnpm site-server:dev`).
	go run $(PKG)

.PHONY: build
build: ## Build the server binary into ./bin.
	go build -trimpath -ldflags="-s -w" -o "$(BIN_DIR)/site-server" $(PKG)

.PHONY: fmt
fmt: ## Format all Go files in place.
	gofmt -w .

.PHONY: fmt-check
fmt-check: ## Fail if any Go file is not gofmt-clean.
	@unformatted=$$(gofmt -l .); \
	if [ -n "$$unformatted" ]; then \
		echo "These files are not gofmt-clean:"; \
		echo "$$unformatted"; \
		echo "Run 'make fmt' to fix."; \
		exit 1; \
	fi

.PHONY: vet
vet: ## Run go vet (built-in static analysis).
	go vet ./...

.PHONY: lint
lint: ## Run golangci-lint (system binary, else ./bin via 'make lint-install').
	@if command -v golangci-lint >/dev/null 2>&1; then \
		golangci-lint run; \
	elif [ -x "$(GOLANGCI)" ]; then \
		"$(GOLANGCI)" run; \
	else \
		echo "golangci-lint not found."; \
		echo "Install it once with 'make lint-install', or see https://golangci-lint.run/welcome/install/"; \
		exit 1; \
	fi

.PHONY: lint-install
lint-install: ## Install golangci-lint into ./bin (kept out of go.mod).
	GOBIN="$(BIN_DIR)" go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_VERSION)

.PHONY: test
test: ## Run all tests with the race detector.
	go test -race ./...

.PHONY: test-cover
test-cover: ## Run tests and print a coverage summary.
	go test -race -covermode=atomic -coverprofile=cover.out ./...
	@go tool cover -func cover.out | grep total:

.PHONY: cover-html
cover-html: test-cover ## Open an HTML coverage report.
	go tool cover -html=cover.out

.PHONY: tidy
tidy: ## Sync go.mod/go.sum with the source.
	go mod tidy
