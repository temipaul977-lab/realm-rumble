// seed1.gno plays six opening matches in one transaction, so the ladder and
// the replays aren't empty when the first visitors arrive. Run seed1.gno and
// seed2.gno once each, after the arena is enabled, with gnokey maketx run.
// They are split in two to stay well under a block's gas limit.
package main

import "gno.land/r/ns/rumble"

func main(cur realm) {
	for _, m := range [][2]string{{"flood", "hunter"}, {"hugger", "rookie"}, {"turtle", "flood"}, {"hunter", "hugger"}, {"rookie", "turtle"}, {"flood", "hugger"}} {
		rumble.Play(cross(cur), m[0], m[1])
	}
	println("matches played so far:", rumble.MatchCount())
}
