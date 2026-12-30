mkdir -p /tmp/w && cp mactest/go.mjs /tmp/w && O=$PWD/out && cd /tmp/w && npm init -y >/dev/null && npm i playwright >/dev/null 2>&1 && npx playwright install webkit >/dev/null 2>&1
node go.mjs http://localhost:8139/ mac $O/webkit.png 120
