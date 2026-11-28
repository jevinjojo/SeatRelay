# SeatRelay

A returned workshop ticket on Base Sepolia admits the next waiting attendee on Ethereum Sepolia. Reactive Omni watches for the cancellation on Lasna. The organizer can close the dashboard before a ticket is returned.

## Run locally

Use Node 22+ and npm. From this folder run:

```sh
npm install --ignore-scripts
npm test
npm start
```

Open http://127.0.0.1:4173 for the interactive walkthrough. It uses example data. Switch to the live view after deployment.

## Deploy to testnets

Stop the local server with Ctrl+C, then run:

```sh
npm run deploy
```

Open http://127.0.0.1:4173/setup in the browser with MetaMask. Select the organizer account funded on all three testnets. Click **Deploy or resume**. Review each network switch and transaction. The wizard deploys Ticket on Base Sepolia, Queue on Ethereum Sepolia, and Relay on Lasna. It binds Queue to Relay once and deposits fee reserves of 0.25 lREACT and 0.002 Sepolia ETH. Gas is additional. The wallet signs each step locally.

Use the same browser, URL and account to resume interrupted setup. The wizard records transaction hashes locally. Download deployment.json at the end and move it next to package.json. Open the dashboard at the root URL. The JSON contains public addresses and setup hashes. No backend signing key is needed.

## Design

| Component | Responsibility |
| --- | --- |
| contracts/Ticket.sol | Organizer issues numbered admissions. Only their holder can cancel. |
| contracts/Relay.sol | Subscribes to the specific ticket contract and cancellation topic. Only Omni can trigger the reaction. |
| contracts/Queue.sol | Accepts callbacks from the configured proxy and bound relay. Maintains FIFO order with constant-time joins and withdrawals. |
| web/ | Walkthrough and live dashboard |
| scripts/ | Compiler, localhost server and resumable browser deployment |
| tests/ | Local EVM integration test with simulated Omni delivery |

One deployment represents one workshop. A cancellation invalidates the original admission. Its replacement is recorded on the destination roster under the same ticket number. Each cancellation can release only one seat, even on duplicate delivery. An empty queue retains the seat for a later arrival. A promoted wallet can receive one replacement admission per workshop. The organizer controls initial issuance. Wallet identity does not establish a unique human identity.

## Operations

Keep both contract reserves funded. If a callback stalls, inspect its status and debt in Reactscan. To top up, call depositTo(address) on the Lasna system contract for Relay, or the Ethereum Sepolia callback proxy for Queue, attaching test currency on the corresponding network. See [Reactive economy](https://dev.reactive.network/economy), [network addresses](https://dev.reactive.network/origins-and-destinations), and [tracing](https://dev.reactive.network/reactscan).

## License

MIT.
