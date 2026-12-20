package service

import (
	"errors"
	"fmt"
	"math"
	"math/rand/v2"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
)

const (
	SignupChallengeTTL = 10 * time.Minute
	// A person needs at least this long to read the question and type the
	// answer. The time is measured on the server.
	signupMinFillTime = 2 * time.Second

	signupMaxKeystrokes    = 64
	signupMaxPointerPoints = 300
	// A pointer path shorter than this many points says nothing about how it
	// was drawn.
	signupMinPointerPoints = 8
)

// SignupKeystroke is one key typed into the answer field: the pause since the
// previous key and how long the key was held, in milliseconds.
type SignupKeystroke struct {
	Gap  int `json:"gap"`
	Hold int `json:"hold"`
}

// SignupBehavior is what the sign-up page observed while the form was filled.
// The browser reports it, so it filters out scripts that post the form
// directly or fill it without input events; it cannot stop a program that
// forges the events.
type SignupBehavior struct {
	Keys []SignupKeystroke `json:"keys"`
	// The answer field received text that was not typed.
	Pasted bool `json:"pasted"`
	// Pointer positions: milliseconds since the form opened, x and y.
	Pointer [][3]int `json:"pointer"`
	// Touches on the page. A phone has no pointer path.
	Touches int `json:"touches"`
	// Tab and Enter presses, the trail of a visitor who uses the keyboard only.
	NavigationKeys int `json:"navigation_keys"`
}

type signupChallengePayload struct {
	Answer int `json:"answer"`
}

// IssueSignupChallenge stores a one-time arithmetic question and returns its
// token and the text to show.
func IssueSignupChallenge() (token, question string, err error) {
	var answer int
	switch rand.IntN(4) {
	case 0:
		a, b := 10+rand.IntN(40), 10+rand.IntN(40)
		question, answer = fmt.Sprintf("%d + %d", a, b), a+b
	case 1:
		a := 20 + rand.IntN(80)
		b := 1 + rand.IntN(a-1)
		question, answer = fmt.Sprintf("%d − %d", a, b), a-b
	case 2:
		a, b := 2+rand.IntN(11), 2+rand.IntN(11)
		question, answer = fmt.Sprintf("%d × %d", a, b), a*b
	default:
		b, quotient := 2+rand.IntN(11), 2+rand.IntN(11)
		question, answer = fmt.Sprintf("%d ÷ %d", b*quotient, b), quotient
	}
	payload, err := common.Marshal(signupChallengePayload{Answer: answer})
	if err != nil {
		return "", "", err
	}
	token, _, err = model.CreateAuthFlow(model.AuthFlowCreate{
		Purpose:   model.AuthFlowPurposeSignupChallenge,
		Payload:   string(payload),
		ExpiresAt: time.Now().Add(SignupChallengeTTL),
	})
	return token, question, err
}

// VerifySignupChallenge consumes the challenge, so every attempt needs a new
// one. It returns an empty reason when the visitor passed, otherwise the name
// of the failed check for the server log; the visitor is told only that the
// verification failed. A nil behavior skips the behaviour checks.
func VerifySignupChallenge(token, answer string, behavior *SignupBehavior) (reason string, err error) {
	answer = strings.TrimSpace(answer)
	if token == "" || answer == "" {
		return "challenge_missing", nil
	}
	flow, err := model.ConsumeAuthFlow(token, model.AuthFlowMatch{Purpose: model.AuthFlowPurposeSignupChallenge})
	if errors.Is(err, model.ErrAuthFlowInvalid) || errors.Is(err, model.ErrAuthFlowExpired) || errors.Is(err, model.ErrAuthFlowConsumed) {
		return "challenge_invalid", nil
	}
	if err != nil {
		return "", err
	}
	var payload signupChallengePayload
	if err := common.UnmarshalJsonStr(flow.Payload, &payload); err != nil {
		return "", err
	}
	if time.Since(flow.CreatedAt) < signupMinFillTime {
		return "too_fast", nil
	}
	if given, err := strconv.Atoi(answer); err != nil || given != payload.Answer {
		return "wrong_answer", nil
	}
	if behavior == nil {
		return "", nil
	}
	return signupBehaviorFailure(*behavior, len(answer)), nil
}

// signupBehaviorFailure names the behaviour check a submission fails, or
// returns an empty string. answerLength is the number of characters the
// visitor had to type.
func signupBehaviorFailure(behavior SignupBehavior, answerLength int) string {
	if len(behavior.Keys) > signupMaxKeystrokes || len(behavior.Pointer) > signupMaxPointerPoints {
		return "malformed"
	}
	// Every character of the answer needs its own key press.
	if behavior.Pasted || len(behavior.Keys) < answerLength {
		return "keyboard"
	}
	for i, key := range behavior.Keys {
		if key.Gap < 0 || key.Hold < 0 || key.Hold > 10_000 {
			return "keyboard"
		}
		// Two different keys are never pressed within a few milliseconds.
		if i > 0 && key.Gap < 10 {
			return "keyboard"
		}
	}
	// The same pause and the same hold time on every key come from a timer.
	if len(behavior.Keys) >= 3 && !slices.ContainsFunc(behavior.Keys[1:], func(key SignupKeystroke) bool {
		return key.Hold != behavior.Keys[0].Hold || key.Gap != behavior.Keys[1].Gap
	}) {
		return "keyboard"
	}

	if len(behavior.Pointer) >= signupMinPointerPoints {
		if !pointerPathLooksHuman(behavior.Pointer) {
			return "pointer"
		}
		return ""
	}
	// A phone is tapped and a keyboard user tabs through the form; neither
	// leaves a pointer path.
	if behavior.Touches > 0 || behavior.NavigationKeys >= 2 {
		return ""
	}
	return "pointer"
}

// pointerPathLooksHuman rejects the paths a script draws: no movement, time
// running backwards, or a straight line at constant speed.
func pointerPathLooksHuman(points [][3]int) bool {
	first, last := points[0], points[len(points)-1]
	if last[0]-first[0] < 100 {
		return false
	}
	chordX, chordY := float64(last[1]-first[1]), float64(last[2]-first[2])
	chord := math.Hypot(chordX, chordY)
	var length, deviation float64
	steps := make([]float64, 0, len(points)-1)
	for i := 1; i < len(points); i++ {
		if points[i][0] < points[i-1][0] {
			return false
		}
		step := math.Hypot(float64(points[i][1]-points[i-1][1]), float64(points[i][2]-points[i-1][2]))
		length += step
		steps = append(steps, step)
		if chord > 0 {
			// Distance of the point from the straight line between the ends.
			offset := math.Abs(chordX*float64(points[i][2]-first[2])-chordY*float64(points[i][1]-first[1])) / chord
			deviation = max(deviation, offset)
		}
	}
	if length < 30 {
		return false
	}
	mean := length / float64(len(steps))
	var variance float64
	for _, step := range steps {
		variance += (step - mean) * (step - mean)
	}
	uniform := math.Sqrt(variance/float64(len(steps)))/mean < 0.05
	straight := chord > 0 && deviation < 1.5
	return !(straight && uniform)
}
