import { toCsv } from './csv';
import type { Category, Expense } from './types';

export function expensesToCsv(list: Expense[], catMap: Map<string, Category>, currency: string): string {
  return toCsv(
    list.map((e) => ({
      Date: e.date,
      Title: e.title,
      Category: catMap.get(e.categoryId)?.name ?? e.categoryId,
      Amount: e.amount,
      Currency: currency,
      Note: e.note ?? '',
      Source: e.source,
      'Bank Description': e.rawDescription ?? '',
    })),
  );
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['﻿' + text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
