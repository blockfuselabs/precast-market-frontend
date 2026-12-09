import { request, RequestDocument, Variables } from 'graphql-request';

export const SUBGRAPH_URL = 'https://api.studio.thegraph.com/query/1723025/precast/version/latest';

const API_KEY = process.env.NEXT_PUBLIC_SUBGRAPH_API_KEY;

export const fetchSubgraph = async <T = any>(
    document: RequestDocument,
    variables?: Variables
): Promise<T> => {
    const headers: Record<string, string> = {};

    if (API_KEY) {
        headers['Authorization'] = `Bearer ${API_KEY}`;
    }

    return request(SUBGRAPH_URL, document, variables, headers);
};

// ── Types ────────────────────────────────────────────────────────────────────

export interface SubgraphMarketCreated {
    marketId: string;
    question: string;
    cId: string;
    startTime: string;
    endTime: string;
    blockTimestamp: string;
}

export interface SubgraphPriceUpdated {
    marketId: string;
    priceYES: string;
    priceNO: string;
    blockTimestamp: string;
}

export interface SubgraphMarketResolved {
    marketId: string;
    yesWon: boolean;
}

export interface SubgraphSharesBought {
    marketId: string;
    cost: string; // USDC (18-decimal) spent on this trade
    priceYES: string;
    priceNO: string;
    blockTimestamp: string;
}

export interface MarketsQueryResult {
    marketCreateds: SubgraphMarketCreated[];
    priceUpdateds: SubgraphPriceUpdated[];
    marketResolveds: SubgraphMarketResolved[];
    sharesBoughts: SubgraphSharesBought[];
}

// ── Queries ──────────────────────────────────────────────────────────────────

export const MARKETS_QUERY = /* GraphQL */ `
    query GetMarkets($where: MarketCreated_filter) {
        marketCreateds(
            first: 1000
            orderBy: blockTimestamp
            orderDirection: desc
            where: $where
        ) {
            marketId
            question
            cId
            startTime
            endTime
            blockTimestamp
        }

        priceUpdateds(
            first: 1000
            orderBy: blockTimestamp
            orderDirection: desc
        ) {
            marketId
            priceYES
            priceNO
            blockTimestamp
        }

        marketResolveds(first: 1000) {
            marketId
            yesWon
        }

        sharesBoughts(
            first: 1000
            orderBy: blockTimestamp
            orderDirection: desc
        ) {
            marketId
            cost
            priceYES
            priceNO
        }
    }
`;

// ── Typed entity models ──────────────────────────────────────────────────────
// The raw event types above mirror the subgraph schema 1:1 (all numeric fields
// arrive as decimal strings). These are the domain shapes the UI consumes.

export interface MarketEntity {
    /** On-chain market id (uint as string). */
    id: string;
    title: string;
    /** IPFS CID for the market metadata JSON. */
    cId: string;
    startTime: number;
    endTime: number;
    createdAt: number;
    /** Implied YES probability, 0-100. Defaults to 50 while no trade exists. */
    probability: number;
    /** Traded volume in USDC, already summed across SharesBought events. */
    volumeUsdc: number;
    resolved: boolean;
    yesWon: boolean;
    isExpired: boolean;
}

export interface TradeEntity {
    marketId: string;
    costUsdc: number;
    priceYES: number;
    priceNO: number;
    timestamp: number;
}

export interface PositionEntity {
    marketId: string;
    /** Net USDC spent by this wallet on the market. */
    costUsdc: number;
    trades: number;
}

export interface MarketStats {
    marketId: string;
    volumeUsdc: number;
    tradeCount: number;
    lastPriceYES: number | null;
}
