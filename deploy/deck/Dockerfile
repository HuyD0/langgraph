# The platform deck on its own: one web page behind a small web server (deploy/deck/README.md).
# Build it from the repository's top folder, so the paths below are found:
#
#     docker build -f deploy/deck/Dockerfile -t daily-drill-deck .
#
# Only the files named here are sent to the build (Dockerfile.dockerignore, beside this file).
#
# Both images below are named by their exact contents (the sha256 part), so the image that is
# checked is the image that is published, and nothing new arrives unseen. When a newer one exists,
# Dependabot opens a pull request (.github/dependabot.yml, each month): that is how the web
# server's security fixes get here.

# Step 1: make the page. src/drill/content/deck.html has no doctype or phone viewport line of its
# own: claude.ai and drill-server add them. wrapper.py adds the same ones, so the page here is the
# page the app serves at /deck.html. It needs Python's standard library only: nothing is installed.
# A second copy is squeezed with gzip now, so the web server never spends time doing it.
FROM python:3.12-alpine@sha256:c5ba3deef00c7758561a0f03c26f44f10589263d40e732b8748e0d1f38f6dd89 AS page
WORKDIR /work
COPY src/drill/server/wrapper.py src/drill/server/deck-shell.html server/
COPY src/drill/server/scenes/rooms.webp src/drill/server/scenes/shifts.webp src/drill/server/scenes/shift.bin server/scenes/
COPY src/drill/server/scenes/handoff.bin src/drill/server/scenes/handoff.webp server/scenes/
COPY src/drill/server/scenes/signal.webp src/drill/server/scenes/rail.webp src/drill/server/scenes/dispatch.webp src/drill/server/scenes/vault.webp src/drill/server/scenes/junction.webp src/drill/server/scenes/sunrise.webp server/scenes/
COPY src/drill/content/tokens.css content/tokens.css
COPY src/drill/content/page/platform.webp src/drill/content/page/emblems.webp content/page/
COPY src/drill/content/deck.html deck.html
RUN python server/wrapper.py deck.html > index.html && gzip -9 -k index.html

# Step 2: serve it. nginx's own "unprivileged" image, on its stable line: it runs as a user that is
# not root and listens on port 8080.
FROM nginx/nginx-unprivileged:stable-alpine-slim@sha256:bb9e3d088ffe714630d4b7bc8f76dd27dd905b24c4436819069555db5fd81e00
COPY deploy/deck/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=page /work/index.html /work/index.html.gz /usr/share/nginx/html/
EXPOSE 8080
