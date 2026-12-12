import { test } from 'node:test';
import assert from 'node:assert/strict';
import { personalHfHeaders } from '../../src/ai/personal-headers';

test('only the Hub receives Authorization and only checked producer routes receive the application credential', () => {
    for (const host of ['manuel2607-slopurself-wan22-validated.hf.space', 'manuel2607-slopurself-wan22-gpu-test.hf.space']) {
        for (const path of ['/identity', '/gradio_api/upload', '/--replicas/fixture/gradio_api/queue/join']) {
            const headers = personalHfHeaders(`https://${host}${path}`, 'personal-fixture-a');
            assert.deepEqual(headers, { Authorization: 'Bearer personal-fixture-a', 'X-HF-Authorization': 'Bearer personal-fixture-a',
                'X-Slop-HF-Authorization': 'Bearer personal-fixture-a' });
        }
        for (const path of ['/config', '/gradio_api/info', '/gradio_api/queue/data?session_hash=fixture', '/other/identity']) {
            assert.deepEqual(personalHfHeaders(`https://${host}${path}`, 'personal-fixture-a'), { 'X-HF-Authorization': 'Bearer personal-fixture-a' });
        }
    }
    assert.deepEqual(personalHfHeaders('https://huggingface.co/api/whoami-v2', 'personal-fixture-b'), { Authorization: 'Bearer personal-fixture-b' });
    assert.deepEqual(personalHfHeaders('https://other.hf.space/identity', 'personal-fixture-b'), { 'X-HF-Authorization': 'Bearer personal-fixture-b' });
    for (const url of ['https://huggingface.co.example.test/api/whoami-v2',
        'https://manuel2607-slopurself-wan22-validated.hf.space.evil.test/identity',
        'http://manuel2607-slopurself-wan22-validated.hf.space/identity',
        'https://user@manuel2607-slopurself-wan22-validated.hf.space/identity',
        'https://manuel2607-slopurself-wan22-validated.hf.space:8443/identity']) {
        assert.deepEqual(personalHfHeaders(url, 'personal-fixture-b'), {});
    }
    assert.deepEqual(personalHfHeaders('https://manuel2607-slopurself-wan22-validated.hf.space/identity'), {});
    assert.throws(() => personalHfHeaders('https://huggingface.co/', 'bad\r\nheader'));
});
