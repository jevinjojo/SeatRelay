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

Use the same browser, URL and account to resume interrupted setup. The wizard records transaction hashes locally. Download deployment.json at the end and move it next to package.json. Open the dashboard at the root URL. The JSON contains public addresses and setup hashes. Include those addresses in your submission. No backend signing key is needed.

## Record a live demonstration

1. Show one workshop and its queue. Use the organizer account to issue a ticket to an account you control on Base Sepolia. Note the ticket number.
2. From a different account with Ethereum Sepolia test ETH, join the waitlist. Show its address at the front. For two attendees, repeat with a third account.
3. Use the ticket holder account to return the ticket. Copy the confirmed Base Sepolia transaction hash. Close the app while Reactive processes it.
4. Open the live dashboard again and inspect the returned ticket. Show the admitted wallet and the changed queue count.
5. Paste the origin hash into [Lasna Reactscan](https://lasna.reactscan.net). Open the matched reaction, then its destination callback transaction. Confirm Queue emitted Promoted with the same seat ID and attendee address. Save the three explorer links for the submission. If no one was waiting, the callback emits Released and the next join emits Promoted.

Keep the video under three minutes. Include the public open-source repo, network and contract address for each deployment, and the three real hashes. Enter Set It and Forget It for the track. The Every Second Counts latency question is inapplicable. Answer the organizer's personal questions from your own experience.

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

Keep both contract reserves funded. If a callback stalls, inspect its status and debt in Reactscan. To top up, call depositTo(address) on the Lasna system contract for Relay, or the Ethereum Sepolia callback proxy for Queue, attaching test currency on the corresponding network. Verify destination receipts and roster state before reporting successful execution. See [Reactive economy](https://dev.reactive.network/economy), [network addresses](https://dev.reactive.network/origins-and-destinations), and [tracing](https://dev.reactive.network/reactscan).

## License

MIT.
