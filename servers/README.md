# Four logical multiplayer rooms

The four JSON files define room IDs 1–4 and display/configuration metadata. They are hosted in one Node.js server process, not four independent game services. Every room has capacity 10 total human players (team allocation balances toward five humans and five aliens). `wsEndpoint` is deliberately empty until a real WebSocket host is deployed and configured. These files are not an online listing by themselves; GitHub Pages serves only static data.
