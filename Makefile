.PHONY: dev down logs reset-data

dev:
	@./scripts/dev.sh

down:
	docker compose down

logs:
	docker compose logs -f frontend backend postgres redis minio

reset-data:
	docker compose exec -T backend python -m seed.seed
