# The platform deck on its own: one web page behind a small web server (deploy/deck/README.md).
# Build it from the repository's top folder, so the paths below are found:
#
#     docker build -f deploy/deck/Dockerfile -t daily-drill-deck .
#
# Only the files named here are sent to the build (Dockerfile.dockerignore, beside this file).
#
# Pin both base images and apply signed Alpine security updates when building.
# Use a fresh build for a release and promote the exact image that passed the checks.

# Step 1: make the page. src/drill/content/deck.html has no doctype or phone viewport line of its
# own: claude.ai and drill-server add them. wrapper.py adds the same ones, so the page here is the
# page the app serves at /deck.html. Only this build stage needs Python and gzip.
# A second copy is squeezed with gzip now, so the web server never spends time doing it.
FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e AS page
WORKDIR /work
COPY src/drill/server/wrapper.py src/drill/server/deck-shell.html server/
COPY src/drill/server/scenes/cab.mp4 src/drill/server/scenes/rooms.webp src/drill/server/scenes/shifts.webp src/drill/server/scenes/shift.bin server/scenes/
COPY src/drill/server/scenes/handoff.bin src/drill/server/scenes/handoff.webp server/scenes/
COPY src/drill/server/scenes/signal.webp src/drill/server/scenes/rail.webp src/drill/server/scenes/dispatch.webp src/drill/server/scenes/vault.webp src/drill/server/scenes/junction.webp src/drill/server/scenes/sunrise.webp server/scenes/
COPY src/drill/server/scenes/reviewer.webp src/drill/server/scenes/transfer.webp src/drill/server/scenes/viaduct.webp src/drill/server/scenes/courier.webp src/drill/server/scenes/switchboard.webp server/scenes/
COPY src/drill/server/scenes/friday/ask.mp3 src/drill/server/scenes/friday/call.mp3 src/drill/server/scenes/friday/confirm.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/early.mp3 src/drill/server/scenes/friday/file.mp3 src/drill/server/scenes/friday/find.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/fixed.mp3 src/drill/server/scenes/friday/guess.mp3 src/drill/server/scenes/friday/holdFinance.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/learn.mp3 src/drill/server/scenes/friday/live.mp3 src/drill/server/scenes/friday/log.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/match.mp3 src/drill/server/scenes/friday/mistake.mp3 src/drill/server/scenes/friday/needed.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/okFinance.mp3 src/drill/server/scenes/friday/opening.mp3 src/drill/server/scenes/friday/pass.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/restore.mp3 src/drill/server/scenes/friday/shrink.mp3 src/drill/server/scenes/friday/site.mp3 server/scenes/friday/
COPY src/drill/server/scenes/friday/stay.mp3 src/drill/server/scenes/friday/wait.mp3 server/scenes/friday/
COPY src/drill/server/scenes/first-train/intro.mp3 src/drill/server/scenes/first-train/review.mp3 src/drill/server/scenes/first-train/held.mp3 src/drill/server/scenes/first-train/mouth.json server/scenes/first-train/
COPY src/drill/content/tokens.css content/tokens.css
COPY src/drill/content/page/platform.webp src/drill/content/page/emblems.webp content/page/
COPY src/drill/content/deck.html deck.html
RUN apk --no-cache upgrade && apk --no-cache add python3 gzip \
    && python3 server/wrapper.py deck.html > index.html && gzip -9 -k index.html

# Step 2: serve it. nginx's own "unprivileged" image, on its stable line: it runs as a user that is
# not root and listens on port 8080.
FROM nginx/nginx-unprivileged:stable-alpine-slim@sha256:68069c02fe0c6c463c156022a2f082488504adef547c2423e94e01e1d92646fd
USER root
RUN apk --no-cache upgrade
USER 101
COPY deploy/deck/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=page /work/index.html /work/index.html.gz /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/deck.html || exit 1
