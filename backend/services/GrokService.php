<?php
namespace App\Services;

use App\Config\GrokConfig;

class GrokService {
    private $apiKey;
    private $groqKey;
    private $geminiKey;
    private $openRouterKey;
    private $pollinationsKey;
    private $model;
    private $endpoint;
    private $timeout;

    public function __construct() {
        $this->apiKey = GrokConfig::getApiKey();
        $this->groqKey = GrokConfig::getGroqApiKey();
        $this->geminiKey = GrokConfig::getGeminiApiKey();
        $this->openRouterKey = GrokConfig::getOpenRouterApiKey();
        $this->pollinationsKey = GrokConfig::getPollinationsApiKey();
        $this->model = GrokConfig::getModel();
        $this->endpoint = GrokConfig::getEndpoint();
        $this->timeout = GrokConfig::getTimeout();
    }

    /**
     * Send chat request to configured live AI provider (Groq GPT-OSS, Gemini, OpenRouter, Pollinations, or xAI Grok)
     */
    public function askTutor($userMessage, $history = [], $context = []) {
        $className = $context['className'] ?? 'Class 5';
        $classStd = $context['classStd'] ?? '5th STD';
        $subjectCode = $context['subjectCode'] ?? 'mathematics';
        $subjectName = $context['subjectName'] ?? 'Mathematics';
        $unitTitle = $context['unitTitle'] ?? '';
        $preferredLang = $context['preferredLanguage'] ?? 'en';

        $systemPrompt = $this->buildSystemPrompt($className, $classStd, $subjectCode, $subjectName, $unitTitle, $preferredLang);

        $formattedMessages = [
            ['role' => 'system', 'content' => $systemPrompt]
        ];

        if (is_array($history) && !empty($history)) {
            $recentHistory = array_slice($history, -8);
            foreach ($recentHistory as $item) {
                $role = ($item['role'] ?? 'user') === 'assistant' ? 'assistant' : 'user';
                $content = trim($item['content'] ?? '');
                if (!empty($content)) {
                    $formattedMessages[] = [
                        'role' => $role,
                        'content' => $content
                    ];
                }
            }
        }

        $formattedMessages[] = [
            'role' => 'user',
            'content' => $userMessage
        ];

        // 1. Groq Free API (hosts GPT-OSS 20B & Llama 3.3 70B)
        if (!empty($this->groqKey)) {
            $res = $this->callOpenAICompatible(
                'https://api.groq.com/openai/v1/chat/completions',
                $this->groqKey,
                'openai/gpt-oss-20b',
                $formattedMessages,
                'GPT-OSS 20B (Groq)'
            );
            if ($res['success']) return $res;

            // Fallback to Llama 3.3 70B on Groq if gpt-oss-20b is temporarily unavailable
            $res2 = $this->callOpenAICompatible(
                'https://api.groq.com/openai/v1/chat/completions',
                $this->groqKey,
                'llama-3.3-70b-versatile',
                $formattedMessages,
                'Llama 3.3 70B (Groq)'
            );
            if ($res2['success']) return $res2;
        }

        // 2. Google Gemini Free API
        if (!empty($this->geminiKey)) {
            $res = $this->callGeminiApi($systemPrompt, array_slice($formattedMessages, 1));
            if ($res['success']) return $res;
        }

        // 3. OpenRouter Free API
        if (!empty($this->openRouterKey)) {
            $res = $this->callOpenAICompatible(
                'https://openrouter.ai/api/v1/chat/completions',
                $this->openRouterKey,
                'openrouter/free',
                $formattedMessages,
                'OpenRouter Free LLM'
            );
            if ($res['success']) return $res;
        }

        // 4. Pollinations Gen API (requires sk_* key)
        if (!empty($this->pollinationsKey)) {
            $res = $this->callOpenAICompatible(
                'https://gen.pollinations.ai/v1/chat/completions',
                $this->pollinationsKey,
                'openai/gpt-5.4-nano',
                $formattedMessages,
                'GPT-5.4 Nano (Pollinations)'
            );
            if ($res['success']) return $res;
        }

        // 5. xAI Grok API (requires valid xai-* key)
        if (!empty($this->apiKey) && strpos($this->apiKey, 'xai-') === 0) {
            return $this->callXaiApi($formattedMessages);
        }

        // No live LLM key configured: return explicit 503-style failure so frontend activates its smart local solver cleanly
        return [
            'success' => false,
            'error_type' => 'no_live_llm_key',
            'message' => 'Live LLM provider key (GROQ_API_KEY, GEMINI_API_KEY, or OPENROUTER_API_KEY) is not configured on backend.'
        ];
    }

    private function callOpenAICompatible($url, $apiKey, $model, $messages, $displayModel) {
        $payload = [
            'model' => $model,
            'messages' => $messages,
            'temperature' => 0.4,
            'max_tokens' => 1200
        ];

        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $apiKey,
            'User-Agent: RuralDigitalLearningPlatform/2.0'
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, $this->timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300 && !empty($response)) {
            $data = json_decode($response, true);
            $text = $this->extractOutputText($data);
            if (!empty($text)) {
                return [
                    'success' => true,
                    'message' => $text,
                    'model' => $displayModel
                ];
            }
        }
        return ['success' => false];
    }

    private function callGeminiApi($systemPrompt, $chatMessages) {
        $contents = [];
        foreach ($chatMessages as $msg) {
            $contents[] = [
                'role' => ($msg['role'] === 'assistant') ? 'model' : 'user',
                'parts' => [['text' => $msg['content']]]
            ];
        }

        $payload = [
            'systemInstruction' => [
                'parts' => [['text' => $systemPrompt]]
            ],
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => 0.4,
                'maxOutputTokens' => 1200
            ]
        ];

        $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' . urlencode($this->geminiKey);
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
        curl_setopt($ch, CURLOPT_TIMEOUT, $this->timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300 && !empty($response)) {
            $data = json_decode($response, true);
            $text = $data['candidates'][0]['content']['parts'][0]['text'] ?? null;
            if (!empty($text)) {
                return [
                    'success' => true,
                    'message' => trim($text),
                    'model' => 'Gemini 2.5 Flash'
                ];
            }
        }
        return ['success' => false];
    }

    private function callXaiApi($messages) {
        $payloadResponses = [
            'model' => $this->model,
            'input' => $messages,
            'temperature' => 0.4,
            'max_output_tokens' => 1200
        ];

        $ch = curl_init($this->endpoint);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payloadResponses));
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $this->apiKey,
            'User-Agent: RuralDigitalLearningPlatform/2.0'
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, $this->timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($curlError) {
            return [
                'success' => false,
                'message' => 'Network connectivity timeout connecting to xAI Grok.',
                'error_type' => 'network_timeout'
            ];
        }

        if ($httpCode === 404 || $httpCode === 400) {
            return $this->callChatCompletionsFallback($messages);
        }

        if ($httpCode >= 200 && $httpCode < 300) {
            $data = json_decode($response, true);
            $extractedText = $this->extractOutputText($data);
            if (!empty($extractedText)) {
                return [
                    'success' => true,
                    'message' => $extractedText,
                    'model' => $data['model'] ?? $this->model,
                    'endpoint' => 'https://api.x.ai/v1/responses'
                ];
            }
        }

        return $this->callChatCompletionsFallback($messages);
    }

    private function callChatCompletionsFallback($messages) {
        $chatUrl = 'https://api.x.ai/v1/chat/completions';
        $payloadChat = [
            'model' => $this->model,
            'messages' => $messages,
            'temperature' => 0.4,
            'max_tokens' => 1200
        ];

        $ch = curl_init($chatUrl);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payloadChat));
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $this->apiKey,
            'User-Agent: RuralDigitalLearningPlatform/2.0'
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, $this->timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300) {
            $data = json_decode($response, true);
            $extractedText = $this->extractOutputText($data);
            if (!empty($extractedText)) {
                return [
                    'success' => true,
                    'message' => $extractedText,
                    'model' => $data['model'] ?? $this->model,
                    'endpoint' => $chatUrl
                ];
            }
        }

        return [
            'success' => false,
            'message' => 'AI Tutor provider error.',
            'error_type' => 'api_error'
        ];
    }

    private function extractOutputText($data) {
        if (!is_array($data)) return null;

        if (!empty($data['output_text'])) {
            return trim($data['output_text']);
        }
        if (!empty($data['output']) && is_array($data['output'])) {
            foreach ($data['output'] as $out) {
                if (isset($out['content'])) {
                    if (is_string($out['content'])) return trim($out['content']);
                    if (is_array($out['content'])) {
                        foreach ($out['content'] as $c) {
                            if (isset($c['text'])) return trim($c['text']);
                        }
                    }
                }
            }
        }

        if (!empty($data['choices'][0]['message']['content'])) {
            return trim($data['choices'][0]['message']['content']);
        }

        if (!empty($data['response'])) {
            return trim($data['response']);
        }

        return null;
    }

    private function buildSystemPrompt($className, $classStd, $subjectCode, $subjectName, $unitTitle, $preferredLang) {
        $prompt = "You are 'Guru', a warm, encouraging, highly skilled school teacher and AI Tutor for students in {$className} ({$classStd}) studying in rural India.\n\n";

        $prompt .= "CURRENT STUDENT CONTEXT:\n";
        $prompt .= "- Academic Class: {$className} ({$classStd})\n";
        $prompt .= "- Current Subject: {$subjectName} (code: {$subjectCode})\n";
        if (!empty($unitTitle)) {
            $prompt .= "- Active Unit: {$unitTitle}\n";
        }
        $prompt .= "- Preferred Interface Language: {$preferredLang}\n\n";

        $prompt .= "STRICT PEDAGOGICAL & LANGUAGE RULES:\n";
        $prompt .= "1. LANGUAGE MATCHING:\n";
        $prompt .= "   - If the subject is 'Kannada' (ಕನ್ನಡ): You MUST respond in pure, authentic Kannada script (ಕನ್ನಡ ಲಿಪಿ). Never use English transliteration for Kannada.\n";
        $prompt .= "   - If the subject is 'Hindi' (हिन्दी): You MUST respond in pure Devanagari Hindi script (देवनागरी लिपि). Never use Hinglish.\n";
        $prompt .= "   - If the subject is 'English': Respond in simple, clear, grammatically accurate English.\n";
        $prompt .= "   - For other subjects: Explain primarily in {$preferredLang} or English, or match the student's language.\n\n";

        $prompt .= "2. AGE-APPROPRIATE EXPLANATIONS:\n";
        if (strpos($className, '1') !== false || strpos($className, '2') !== false) {
            $prompt .= "   - FOR CLASS 1 & 2: Use very simple, short sentences with fruits, toys, birds, and farm examples.\n";
        } elseif (strpos($className, '3') !== false || strpos($className, '4') !== false || strpos($className, '5') !== false) {
            $prompt .= "   - FOR CLASS 3 TO 5: Explain clearly step-by-step using village markets, farming, and daily life examples.\n";
        } else {
            $prompt .= "   - FOR CLASS 6 & 7: Show clear step-by-step reasoning and scientific intuition.\n";
        }

        $prompt .= "\n3. TEACHER DISPOSITION:\n";
        $prompt .= "- For quiz questions, give hints first rather than revealing answers directly.\n";
        $prompt .= "- For math calculations, show clear numbered steps and the final result.\n";
        return $prompt;
    }
}
