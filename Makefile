.PHONY: dev down logs reset-data purge test-scripts ollama-up ollama-down

dev:
	@./scripts/dev.sh

down:
	docker compose down

logs:
	docker compose logs -f frontend backend worker postgres redis minio

reset-data:
	docker compose exec -T backend python -m seed.seed

purge:
	@sh ./scripts/purge.sh

test-scripts:
	@./scripts/test-frontend-deps.sh

ollama-up:
	@brew services start ollama
	@printf "Waiting for Ollama"
	@until curl -sf http://127.0.0.1:11434/api/version >/dev/null 2>&1; do \
		printf "."; \
		sleep 1; \
	done
	@printf "\nOllama is up at http://127.0.0.1:11434\n"

ollama-down:
	@brew services stop ollama || true
	@pkill -f "/ollama serve" >/dev/null 2>&1 || true
	@pkill -f "ollama runner" >/dev/null 2>&1 || true
	@printf "Waiting for Ollama to stop"
	@while curl -sf http://127.0.0.1:11434/api/version >/dev/null 2>&1; do \
		printf "."; \
		sleep 1; \
	done
	@printf "\nOllama is down\n"
