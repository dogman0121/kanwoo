import type Meta from "@/types/meta"

export function getMangaCreateDefaults(lookup?: Pick<Meta["manga"], "types" | "statuses"> | null) {
    return {
        typeId: lookup?.types.find(type => type.name === "нет")?.id ?? ("" as const),
        statusId: lookup?.statuses.find(status => status.name === "нет")?.id ?? ("" as const),
        year: 2026,
    }
}
