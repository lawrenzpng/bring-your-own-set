# Bring Your Own Set

Online chess for two players, where each player picks their own themed pieces.

- Create a game, send the link, and play. No accounts.
- Six hand-drawn sets: Staunton, Cats, Ocean, Space, Pixel and Bauhaus.
- Eight accent colours and five boards. Your opponent sees the set you chose.
- Full chess rules, draw offers, resigning, rematches, and reconnecting after a reload.
- Two players can also share one device.

## Run it

There is no build step. Serve this folder with any static web server, for example `npx serve`, and open the address it prints.

## How online play works

The site is static. Moves travel as AES-GCM encrypted messages through public MQTT brokers (EMQX, HiveMQ and Mosquitto) at the same time, so the game keeps working if one is down. The key is derived from the game code, so share the link only with your opponent. Each browser checks every move against the rules.

The public brokers are free and come without an uptime guarantee. To use your own, edit `BROKERS` in `net.js`.

## Files

| File | What it does |
| --- | --- |
| `pieces.js` | Piece artwork and themes. Add a set here. |
| `app.js` | Board, rules flow and controls |
| `net.js` | Encrypted link between the players |
| `chess.js` | [chess.js](https://github.com/jhlywa/chess.js) 1.4.0, BSD-2-Clause |
