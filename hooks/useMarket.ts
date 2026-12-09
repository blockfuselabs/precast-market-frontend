import { useReadContract } from "wagmi"
import { CONTRACT_ADDRESS } from "@/lib/constants"
import LMSRABI from "@/lib/LMSRABI.json"
import { Market } from "@/lib/types"
import { formatEther } from "viem"
import { useEffect, useState } from "react"
import { fetchIPFSMetadata, getIPFSUrl } from "@/lib/ipfs"

/**
 * `markets(uint256)` returns a fixed 10-tuple:
 * [exists, b, qYes, qNo, startTime, endTime, resolved, yesWon, question, cId]
 */
type MarketTuple = readonly [
    boolean,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    boolean,
    boolean,
    string,
    string,
]

const asMarketTuple = (value: unknown): MarketTuple | null =>
    Array.isArray(value) && value.length === 10 ? (value as unknown as MarketTuple) : null

export function useMarket(marketId: string) {
    const id = BigInt(marketId)

    const { data: marketData, isLoading: isLoadingMarket, refetch: refetchMarketData } = useReadContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: LMSRABI,
        functionName: "markets",
        args: [id],
    })

    // 2. Fetch Price
    const { data: priceData, isLoading: isLoadingPrice, refetch: refetchPriceData } = useReadContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        abi: LMSRABI,
        functionName: "priceYES",
        args: [id],
    })

    // 3. Fetch Metadata
    const [metadata, setMetadata] = useState<any>(null)
    const [isLoadingMetadata, setIsLoadingMetadata] = useState(false)

    useEffect(() => {
        if (!marketData) return

        const fetchMetadata = async () => {
            const tuple = asMarketTuple(marketData)
            const cId = tuple?.[9]

            if (!cId) return

            setIsLoadingMetadata(true)
            const meta = await fetchIPFSMetadata(cId)
            setMetadata(meta)
            setIsLoadingMetadata(false)
        }

        fetchMetadata()
    }, [marketData])

    // 4. Transform Data
    let market: Market | null = null

    const tuple = asMarketTuple(marketData)

    if (tuple) {
        const [, , , , startTime, endTime, resolved, yesWon, question, cId] = tuple

        // Parse Price
        let probability = 50
        if (priceData) {
            const priceWei = priceData as bigint
            probability = parseFloat(formatEther(priceWei)) * 100
        }

        // Image
        let imageUrl = "/bitcoin-concept.png"
        if (metadata?.image) {
            if (metadata?.imageSource === "cloudinary") {
                imageUrl = metadata.image;
            } else {

                imageUrl = getIPFSUrl(metadata.image)
            }
        } else if (cId && cId.includes("TestImageCid")) {
            imageUrl = "/super-bowl-atmosphere.png"
        }

        market = {
            id: marketId,
            title: question,
            image: imageUrl,
            type: "binary",
            outcomes: [
                { name: "Yes", probability: Math.round(probability) },
                { name: "No", probability: 100 - Math.round(probability) },
            ],
            volume: "0", // Placeholder
            tag: "Crypto", // Placeholder
            description: metadata?.description || "",
            resolutionSource: metadata?.resolutionSource || "",
            category: metadata?.category || "General",
            startDate: startTime ? new Date(Number(startTime) * 1000).toLocaleString() : "",
            endDate: endTime ? new Date(Number(endTime) * 1000).toLocaleString() : "",
            startTime: startTime ? Number(startTime) : undefined,
            endTime: endTime ? Number(endTime) : undefined,
            resolved,
            yesWon,
            isExpired: endTime ? new Date() > new Date(Number(endTime) * 1000) : false,
        } as Market
    }

    const refetchMarket = async () => {
        await Promise.all([refetchMarketData(), refetchPriceData()])
    }

    return {
        market,
        isLoading: isLoadingMarket || isLoadingPrice || isLoadingMetadata,
        refetchMarket
    }
}
