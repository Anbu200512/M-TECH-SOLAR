export const fmtMoney = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN') : '-';
export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-IN') : '-';

export const paymentBadge = (status) => {
  const map = {
    PAID: 'bg-green-100 text-green-800',
    PARTIALLY_PAID: 'bg-amber-100 text-amber-800',
    UNPAID: 'bg-red-100 text-red-800',
    DRAFT: 'bg-gray-100 text-gray-700',
    FINALIZED: 'bg-blue-100 text-blue-800',
    CANCELLED: 'bg-red-100 text-red-700'
  };
  return map[status] || 'bg-gray-100 text-gray-700';
};

export const statusLabel = (s) => (s || '').replace(/_/g, ' ');

export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  window.URL.revokeObjectURL(url);
};
