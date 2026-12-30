xcrun simctl list runtimes | tail -5
D=$(xcrun simctl list devices available | grep -E "iPhone 1[5-9]|iPhone Air" | head -1 | grep -oE "[0-9A-F-]{36}"); echo "device $D"
xcrun simctl boot $D; xcrun simctl bootstatus $D -b | tail -1
xcrun simctl openurl $D "http://localhost:8139/"
for t in 30 90 170; do sleep $([ $t = 30 ] && echo 30 || ([ $t = 90 ] && echo 60 || echo 80)); xcrun simctl io $D screenshot out/iphone-$t.png; done
