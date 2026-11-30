"use client"
import dynamic from "next/dynamic"
import { Skeleton } from "./shared"
export const LazyChart = dynamic(() => import("./chart"), { ssr: false, loading: () => <Skeleton /> })
