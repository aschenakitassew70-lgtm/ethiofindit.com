export type FaioeIconState = 'offline' | 'ready' | 'processing' | 'success' | 'error';

export type FaioeModuleId =
  | 'radar'
  | 'discovery'
  | 'matching'
  | 'compiler'
  | 'deal-network'
  | 'partner-network'
  | 'revenue'
  | 'agents'
  | 'earning-radar';

export interface EngineEndpointProbe {
  key: 'fgcx' | 'fgee' | 'fgdan';
  name: string;
  baseUrl: string;
  reachable: boolean;
  httpStatus: number | null;
  checkedAt: string;
  error: string | null;
}

export interface FaioeLiveStatus {
  state: FaioeIconState;
  label: string;
  detail: string;
  checkedAt: string;
  lastSuccessAt: string | null;
  lastSuccessSummary: string | null;
  lastError: string | null;
  engines: {
    fgcx: EngineEndpointProbe;
    fgee: EngineEndpointProbe;
    fgdan: EngineEndpointProbe;
  };
  connectedCount: number;
  totalCount: number;
}
