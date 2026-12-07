import { VideoSourceType, ProcessingJobStatus } from '@clipverse/shared';

export function getApiStatus() {
  return {
    service: 'CLIPVERSE API',
    status: 'online',
    timestamp: new Date().toISOString(),
    supportedSources: Object.values(VideoSourceType),
    supportedJobStates: Object.values(ProcessingJobStatus),
  };
}

console.log('CLIPVERSE API service initialized.');
