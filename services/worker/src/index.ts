import { ProcessingJobStatus, RenderJobPayload } from '@clipverse/shared';

export function handleRenderJob(payload: RenderJobPayload) {
  console.log(`Processing render job for clip ${payload.clipId} with ratio ${payload.aspectRatio}`);
  return {
    clipId: payload.clipId,
    status: ProcessingJobStatus.COMPLETED,
    processedAt: new Date().toISOString(),
  };
}

console.log('CLIPVERSE Worker service ready for jobs.');
