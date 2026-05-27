.PHONY: dev install stop migrate

install:
	cd backend && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt

migrate:
	cd backend && source venv/bin/activate && python manage.py migrate

stop:
	lsof -ti:5001 | xargs kill -9 2>/dev/null || true

dev: stop
	cd backend && source venv/bin/activate && python manage.py runserver 0.0.0.0:5001
