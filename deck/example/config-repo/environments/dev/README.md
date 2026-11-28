# environments/__DECK_ENV_DEV__

The working folder of the two `__DECK_ENV_DEV__` stacks (`project_root` in Spacelift).
It holds no Terraform: before each run, a hook copies the layer's code here
from the __DECK_REPO_RUNBOOK_TITLE__ (`stack-types/<layer>/`).
