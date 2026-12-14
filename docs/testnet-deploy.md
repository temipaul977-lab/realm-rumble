# Realm Rumble: testnet (Onyx, onyx-1) deploy record

Deployer: g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3 · 13 Dec 2026 · packages park as "Not Yet Enabled" until GPAS review.

| Package | Height | Tx hash |
| --- | --- | --- |
| p/…/trails | 1833783 | +x2hdoLhp9b7gVyG24Sgn9W5K1YqsAclHOGwDrGtpaY= |
| r/…/rumble | 1833790 | RxusRn4OJWvqaShwfeY5erZ/gNV1VDAWyZ04azkYkZA= |
| r/…/bots/hugger | 1834274 | 612XTkcyPmB8KHjwU6WJL0p3sgOrFta8/b8sBFoqw+Q= |
| r/…/bots/crasher | 1834431 | BCIim7tVH+03TKy2CFk9nTTDmhJrB2XuUiiMdTSNqPY= |
| r/…/bots/rookie | 1834884 | LtrmxwDIsCTXpz3QwXr/5OMmDUyinwq9PPvPXksK1I0= |
| r/…/bots/flood | 1834890 | ud74WW+w5ANU37ETv11A++B/3rYWnH2kTHzPaZ+T+Q8= |
| r/…/bots/looper | 1834897 | 8TZdg95/e8+x4NY/J6yczr6nfLEOHTXJeffTNAq0qDM= |
| r/…/bots/liar | 1835106 | UO9tvK3UpWmyaEfgo1s3BjePDStNBbiUeUPj282UIEw= |
| r/…/bots/cheater | 1835111 | yYJ4kNVqrpoT+2+/u5KnN/RMLmYke/q3dtL++SBKV3Y= |

Total spent: 1.1 GNOT in fees (300 → 298.9 GNOT). No storage deposit is taken while packages are parked.

## Enabled and seeded (14 Dec)

gno.land's review enabled all 9 packages by 00:05 UTC on 14 Dec (block ~1842142).
The storage deposit for the enabled code, about 17.5 GNOT, was taken then.

Opening matches: one transaction with 12 rated matches between the house bots
(including `liar` losing on an illegal move) and 3 stepped matches started for
`crasher`, `looper` and `cheater`:
`Do3+TMMtOg+hyeIi/hVbqSUQgndsHHUHZ3nd2THM5AA=` (cost about 5 GNOT).

Referee demo settled after the 100-block deadline: one transaction with
`Claim(12)`, `Claim(13)`, `Claim(14)`:
`RnkvSLRRupNn9hTyqb7bj8BG0f92gRot0/RcFCCQyvE=`. hugger, flood and rookie
won on timeout against crasher, looper and cheater.

The testnet doesn't accept `maketx run` from ordinary accounts, so launch
transactions are built as one multi-message `MsgCall` transaction, signed
once with `gnokey sign` and sent with `gnokey broadcast`.
