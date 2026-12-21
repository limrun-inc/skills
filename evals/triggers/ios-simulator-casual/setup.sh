#!/bin/bash
# The prompt names build/; an empty workspace makes the agent search for the app instead.
mkdir -p build/Shop.app
printf '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.acme.shop</string></dict></plist>\n' > build/Shop.app/Info.plist
