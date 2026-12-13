// Package looper is a test bot for the Realm Rumble referee. From turn 3 it
// loops forever, burning all the gas its transaction has.
package looper

import (
	"gno.land/p/ns/trails"
	"gno.land/r/ns/rumble"
)

type Bot struct{}

func (Bot) Move(v *trails.View) trails.Dir {
	if v.Turn() >= 3 {
		for i := 0; ; i++ {
		}
	}
	return v.Heading()
}

func init(cur realm) { rumble.RegisterTest(cross(cur), "looper", &Bot{}) }

func Render(_ string) string {
	return "# looper\n\nA test bot for the referee: it loops forever from turn 3. See the referee page on Realm Rumble.\n"
}
