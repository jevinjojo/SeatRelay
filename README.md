<img src="media/seatrelay-logo.png" alt="SeatRelay ticket logo" width="96" height="96">

# SeatRelay

A returned workshop ticket on Base Sepolia admits the next waiting attendee on Ethereum Sepolia. Reactive Omni watches for the cancellation on Lasna. The organizer can close the dashboard before a ticket is returned.

**[Open the live dashboard](https://seatrelay.vercel.app)** and select **Live testnet**. The workshop roster shows who currently holds a ticket and who was admitted from the waitlist. Anyone can read it without connecting a wallet. Attendees who connect their wallet can find and return their active tickets under **My tickets**.

## Follow ticket #2

Wallet `0x97CA…5856` was first in line when the holder returned ticket #2. The queue admitted that wallet under the same ticket number. These are the three transactions behind the handoff.

| Network | What happened | Receipt |
| --- | --- | --- |
| Base Sepolia | The ticket contract recorded the return of ticket #2. | [Ticket return](https://sepolia.basescan.org/tx/0xf06364e01d30d5ee2384b17844bfa6b86ce532dc9146ca89cba82e839deda847) |
| Reactive Lasna | The relay received the cancellation event and requested a callback. | [Reaction and callback trace](https://lasna.reactscan.net/tx/0xc5d8a24a439ebb7c6d6f0db6ce05e10f8a67cf8bb051c7c2e25494361168ac69) |
| Ethereum Sepolia | The queue recorded the admission and removed the attendee from the waitlist. | [Admission receipt](https://sepolia.etherscan.io/tx/0x9591fcc73f7b53308607bfece4eeb3ed3ef59b9a27b7cd26b145751d6f0f9ec5) |

The public contract addresses and deployment transaction hashes are in [deployment.json](deployment.json).

## Run locally

Use Node 22+ and npm. From this folder run:

```sh
npm install --ignore-scripts
npm test
npm start
```

Open http://127.0.0.1:4173 for the interactive walkthrough with example data. Select **Live testnet** to use the existing deployment.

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

[MIT](LICENSE).
