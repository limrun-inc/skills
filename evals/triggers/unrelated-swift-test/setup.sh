#!/bin/bash
# A real file keeps the agent on the task, so "no Limrun skill" is tested rather than skipped.
mkdir -p Sources/Shop
cat > Sources/Shop/Price.swift <<'SWIFT'
import Foundation

func formatPrice(_ cents: Int, currency: String = "USD") -> String {
    let formatter = NumberFormatter()
    formatter.numberStyle = .currency
    formatter.currencyCode = currency
    return formatter.string(from: NSNumber(value: Double(cents) / 100)) ?? ""
}
SWIFT
