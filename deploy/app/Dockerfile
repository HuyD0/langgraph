# The whole course and its server in one image, for Kubernetes (deploy/app/README.md).
# Build it from the repository's top folder, so the paths below are found:
#
#     docker build -f deploy/app/Dockerfile --build-arg VERSION="$(git rev-parse --short HEAD)" -t daily-drill .
#
# Only the files named in Dockerfile.dockerignore, beside this file, are sent to the build.
# Python 3.12 is the version CI runs the tests on. Both images are pinned to their exact contents.

# Step 1: install the packages uv.lock names, each checked against its recorded hash.
FROM ghcr.io/astral-sh/uv:0.12.24@sha256:3af4716e991d6956a41e573eab705d0ee08500cd829ed30293eb8472f372c65a AS uv

FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76 AS packages
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project --extra lakebase

# Step 2: the image that runs. It has no build tools of ours and no copy of uv.
FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
WORKDIR /app
COPY --from=packages /app/.venv .venv
# The code runs from its folder, not as an installed package: it looks for its content beside itself.
COPY src src
COPY content-packs content-packs
# One lesson has the learner build this skill, so the page carries its files.
COPY .claude/skills/vet-ai-use-case .claude/skills/vet-ai-use-case
COPY pyproject.toml ./
# There is no git here, so the build says which version this is. Traces and the logs show it.
ARG VERSION=unknown
RUN printf '%s\n' "$VERSION" > .drill-version && python -m compileall -q src
ENV PATH=/app/.venv/bin:$PATH PYTHONPATH=/app/src PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    HOME=/tmp DRILL_HOME=/tmp/daily-drill
# A number, not a name, so Kubernetes can tell that it isn't root.
USER 10001:10001
EXPOSE 8787
# DRILL_HOST is left unset on purpose. Until you set it, the server answers only inside its own
# container, so the image can't be opened to a network with no sign-in by accident.
CMD ["python", "-m", "drill.server.api"]
