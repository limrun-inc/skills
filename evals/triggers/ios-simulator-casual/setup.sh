#!/bin/bash
# The prompt names build/; without the app there the agent asks for it instead of testing.
mkdir -p build/Shop.app
printf '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.acme.shop</string></dict></plist>\n' > build/Shop.app/Info.plist
