.DEFAULT_GOAL := help
.PHONY: help up down dev logs test test-api test-web generate check-generate storybook admin-password

# Use the project's Java when SDKMAN has it, otherwise whatever is on the PATH
JAVA_25 := $(HOME)/.sdkman/candidates/java/$(shell sed -n 's/^java=//p' .sdkmanrc)
ifneq ($(wildcard $(JAVA_25)),)
export JAVA_HOME := $(JAVA_25)
endif

# The API tests start Postgres through this socket
PODMAN_SOCKET := /run/user/$(shell id -u)/podman/podman.sock
ifneq ($(wildcard $(PODMAN_SOCKET)),)
export DOCKER_HOST ?= unix://$(PODMAN_SOCKET)
endif

help: ## Show this list
	@awk -F ':.*## ' '/^[a-z-]+:.*## / { printf "  make %-16s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

up: ## Build and start everything in containers, at http://localhost:5173
	@./scripts/init-env.sh
	podman-compose build api web
	podman-compose up -d postgres keycloak
	@# podman-compose keeps running the old containers after a build, unless told otherwise
	podman-compose up -d --force-recreate --no-deps api web
	@echo "Running at $$(sed -n 's/^WEB_URL=//p' .env)"

down: ## Stop the containers, keeping accounts and training data
	podman-compose down

dev: ## Run the api and web app from source, restarting or reloading on every change
	@./scripts/dev.sh

logs: ## Follow the container logs, or one with: make logs s=api
	podman-compose logs -f $(s)

test: ## Run all tests, both sides at the same time
	@$(MAKE) --no-print-directory -j2 --output-sync=target test-api test-web

test-api: ## Run the Java tests, for which podman or docker has to be running
	mvn -q -f backend/pom.xml verify
	@echo "Java tests passed"

test-web: web/node_modules ## Type check and test the web app
	npm --prefix web run typecheck
	npm --prefix web test

generate: web/codegen/node_modules ## Update the web client after changing api/openapi.yaml (the Java build does its own)
	npm --prefix web run generate

check-generate: ## Fail when the client is behind the contract
	@before="$$(mktemp -d)"; trap 'rm -rf "$$before"' EXIT; cp -r web/src/api/generated "$$before/generated"; \
	  $(MAKE) --no-print-directory generate > /dev/null && diff -r "$$before/generated" web/src/api/generated && echo "The client matches the contract."

storybook: web/node_modules ## Browse the components on port 6006
	npm --prefix web run storybook

admin-password: ## Show the password of the Keycloak admin
	@sed -n 's/^KEYCLOAK_ADMIN_PASSWORD=//p' .env

web/node_modules: web/package-lock.json
	npm --prefix web ci
	@touch $@

web/codegen/node_modules: web/codegen/package-lock.json
	npm --prefix web/codegen ci
	@touch $@
