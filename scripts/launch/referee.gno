// referee.gno opens three stepped matches against bots that can never move:
// crasher panics, looper burns all its gas and cheater's move is refused
// because it tries to edit its own rating. Each of these would make a
// one-transaction match fail, so the seed scripts leave them out. After 100 blocks (about
// 10 minutes), claim.gno settles all three as timeout wins for their opponents.
// Only the owner of a bot can start a stepped match, so the key that
// deployed the test bots must run this.
package main

import "gno.land/r/ns/rumble"

func main(cur realm) {
	a := rumble.Start(cross(cur), "crasher", "hugger")
	b := rumble.Start(cross(cur), "looper", "flood")
	c := rumble.Start(cross(cur), "cheater", "rookie")
	println("stepped matches:", a, b, c, "- claim them after 100 blocks")
}
