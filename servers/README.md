# Fortress Cave bridge multiplayer rooms

These four JSON files configure room names, fixed PeerJS signalling IDs, and a 10-human-player limit. They are **not dedicated server processes**.

The multiplayer demo uses PeerJS/WebRTC. The first player to open a free room runs its match host in that player's browser; up to nine other human players can connect to that host. Match data travels directly over WebRTC after PeerJS Cloud brokers the connection. The host must keep the page open and online; leaving ends the room. WebRTC connections can fail on networks that block peer-to-peer traffic because no TURN relay is configured.

GitHub Pages serves the game files but does not run the match server. A persistent dedicated host would require deploying a separate backend and TURN service.
