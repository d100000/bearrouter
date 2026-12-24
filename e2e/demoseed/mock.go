package main

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
)

const mockReply = "这是本地演示上游返回的内容，没有调用真实模型。请求已经走完鉴权、选择渠道、扣费和记录日志的完整流程，可以到用量日志里查看这一条。"

type mockRequest struct {
	Model    string `json:"model"`
	Stream   bool   `json:"stream"`
	Messages []struct {
		Content any `json:"content"`
	} `json:"messages"`
}

// serveMock answers chat completions like an OpenAI-compatible upstream, so
// the demo site works without a real provider.
func serveMock(address string) error {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /v1/models", func(w http.ResponseWriter, _ *http.Request) {
		data := make([]map[string]any, 0, len(models))
		for _, model := range models {
			data = append(data, map[string]any{"id": model.name, "object": "model"})
		}
		writeJSON(w, map[string]any{"object": "list", "data": data})
	})
	mux.HandleFunc("POST /v1/chat/completions", answerChat)
	server := &http.Server{Addr: address, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	return server.ListenAndServe()
}

func answerChat(w http.ResponseWriter, r *http.Request) {
	var request mockRequest
	if err := common.DecodeJson(http.MaxBytesReader(w, r.Body, 32<<20), &request); err != nil {
		http.Error(w, "invalid request", http.StatusBadRequest)
		return
	}
	prompt := 0
	for _, message := range request.Messages {
		prompt += len([]rune(fmt.Sprint(message.Content)))
	}
	words := []rune(mockReply)
	usage := map[string]any{"prompt_tokens": prompt + 8, "completion_tokens": len(words), "total_tokens": prompt + 8 + len(words)}
	id, created := fmt.Sprintf("chatcmpl-demo-%d", time.Now().UnixNano()), time.Now().Unix()
	if !request.Stream {
		writeJSON(w, map[string]any{
			"id": id, "object": "chat.completion", "created": created, "model": request.Model, "usage": usage,
			"choices": []any{map[string]any{"index": 0, "finish_reason": "stop", "message": map[string]any{"role": "assistant", "content": mockReply}}},
		})
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	send := func(delta map[string]any, finish any, usage any) {
		chunk, _ := common.Marshal(map[string]any{
			"id": id, "object": "chat.completion.chunk", "created": created, "model": request.Model, "usage": usage,
			"choices": []any{map[string]any{"index": 0, "delta": delta, "finish_reason": finish}},
		})
		fmt.Fprintf(w, "data: %s\n\n", chunk)
		if flusher, ok := w.(http.Flusher); ok {
			flusher.Flush()
		}
	}
	send(map[string]any{"role": "assistant", "content": ""}, nil, nil)
	for start := 0; start < len(words); start += 6 {
		send(map[string]any{"content": string(words[start:min(start+6, len(words))])}, nil, nil)
		time.Sleep(25 * time.Millisecond)
	}
	send(map[string]any{}, "stop", usage)
	fmt.Fprint(w, "data: [DONE]\n\n")
}

func writeJSON(w http.ResponseWriter, body any) {
	data, err := common.Marshal(body)
	if err != nil {
		http.Error(w, strings.TrimSpace(err.Error()), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(data)
}
