package service

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestSignupBehaviorChecks(t *testing.T) {
	keys := func(pairs ...int) []SignupKeystroke {
		list := make([]SignupKeystroke, 0, len(pairs)/2)
		for i := 0; i+1 < len(pairs); i += 2 {
			list = append(list, SignupKeystroke{Gap: pairs[i], Hold: pairs[i+1]})
		}
		return list
	}
	curve := func(points int) [][3]int {
		path := make([][3]int, 0, points)
		for i := range points {
			path = append(path, [3]int{i * 55, 40 + i*13 + i*i, 500 - i*21 + (i%4)*6})
		}
		return path
	}
	line := func(points int) [][3]int {
		path := make([][3]int, 0, points)
		for i := range points {
			path = append(path, [3]int{i * 50, 100 + i*10, 100 + i*10})
		}
		return path
	}
	typed := keys(0, 92, 188, 71, 243, 104)

	cases := []struct {
		name     string
		behavior SignupBehavior
		answer   int
		want     string
	}{
		{"mouse and typing", SignupBehavior{Keys: typed, Pointer: curve(20)}, 3, ""},
		{"corrected with backspace", SignupBehavior{Keys: keys(0, 80, 150, 66, 420, 90, 300, 75, 210, 81), Pointer: curve(9)}, 2, ""},
		{"phone", SignupBehavior{Keys: keys(0, 0, 310, 0), Touches: 6}, 2, ""},
		{"keyboard only", SignupBehavior{Keys: typed, NavigationKeys: 4}, 3, ""},
		{"one digit", SignupBehavior{Keys: keys(0, 70), Pointer: curve(8)}, 1, ""},
		{"pointer returns to its start", SignupBehavior{Keys: typed, Pointer: append(curve(10), [3]int{600, 40, 500})}, 3, ""},

		{"nothing recorded", SignupBehavior{}, 2, "keyboard"},
		{"answer set by script", SignupBehavior{Pointer: curve(20)}, 2, "keyboard"},
		{"fewer keys than characters", SignupBehavior{Keys: keys(0, 80), Pointer: curve(20)}, 3, "keyboard"},
		{"pasted", SignupBehavior{Keys: typed, Pasted: true, Pointer: curve(20)}, 3, "keyboard"},
		{"keys at timer intervals", SignupBehavior{Keys: keys(0, 50, 100, 50, 100, 50), Pointer: curve(20)}, 3, "keyboard"},
		{"keys within a millisecond", SignupBehavior{Keys: keys(0, 60, 1, 70), Pointer: curve(20)}, 2, "keyboard"},
		{"negative timing", SignupBehavior{Keys: keys(0, -5, 120, 70), Pointer: curve(20)}, 2, "keyboard"},
		{"no pointer, touch or tab", SignupBehavior{Keys: typed}, 3, "pointer"},
		{"too few pointer points", SignupBehavior{Keys: typed, Pointer: curve(5)}, 3, "pointer"},
		{"straight line at constant speed", SignupBehavior{Keys: typed, Pointer: line(30)}, 3, "pointer"},
		{"pointer that never moves", SignupBehavior{Keys: typed, Pointer: make([][3]int, 20)}, 3, "pointer"},
		{"time running backwards", SignupBehavior{Keys: typed, Pointer: append(curve(10), [3]int{100, 900, 900}, [3]int{700, 950, 950})}, 3, "pointer"},
		{"oversized key list", SignupBehavior{Keys: make([]SignupKeystroke, signupMaxKeystrokes+1), Pointer: curve(20)}, 2, "malformed"},
		{"oversized pointer list", SignupBehavior{Keys: typed, Pointer: make([][3]int, signupMaxPointerPoints+1)}, 3, "malformed"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			assert.Equal(t, tc.want, signupBehaviorFailure(tc.behavior, tc.answer))
		})
	}
}
