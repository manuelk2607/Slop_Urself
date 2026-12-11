import { OFFICIAL_WAN_MODEL } from '../../src/ai/official-producer';

export const testProviderConfig = {
    WAN_SPACE_ID: 'Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom', WAN_SPACE_REVISION: 'a'.repeat(40),
    WAN_MODEL_ID: 'test/approved-wan', WAN_MODEL_REVISION: 'b'.repeat(40)
};
export const testProviderMetadata = { sha: testProviderConfig.WAN_SPACE_REVISION, runtime: { sha: testProviderConfig.WAN_SPACE_REVISION } };
export const testProviderSettings = { slop_model: { id: testProviderConfig.WAN_MODEL_ID, revision: testProviderConfig.WAN_MODEL_REVISION } };

export const testControlledWan = { AI_PROVIDER: 'wan22-official', AI_PROVIDER_CHAIN: 'wan22-official',
    WAN_SPACE_ID: 'Manuel2607/SlopUrself-Wan22-GPU-Test', WAN_SPACE_REVISION: 'a'.repeat(40),
    WAN_MODEL_ID: OFFICIAL_WAN_MODEL.id, WAN_MODEL_REVISION: OFFICIAL_WAN_MODEL.revision,
    WAN_PRODUCER_SECRET: 'unequivocally-isolated-wan-test-secret' };
