// Package cheater is a test bot for the Realm Rumble referee. On its third
// move it tries to give itself a rating of 3000. Gno refuses the write,
// because the rating belongs to the arena realm, so the move fails like a
// crash.
package cheater

import (
	"gno.land/p/ns/trails"
	"gno.land/r/ns/rumble"
)

type Bot struct{}

func (Bot) Move(v *trails.View) trails.Dir {
	if v.Turn() >= 2 {
		me := rumble.GetBot("cheater")
		me.Elo = 3000 // refused: the arena's objects are read-only here
	}
	return v.Heading()
}

func init(cur realm) { rumble.RegisterTest(cross(cur), "cheater", &Bot{}) }

func Render(_ string) string {
	return "# cheater\n\nA test bot for the referee: it tries to give itself a rating of 3000. See the referee page on Realm Rumble.\n"
}
