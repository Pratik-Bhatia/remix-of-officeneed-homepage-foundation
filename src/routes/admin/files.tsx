import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { listAdminFileRecords, getAdminFileLinks } from "@/lib/admin-files.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/files")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Private customer files — Officeneed" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminFilesPage,
});

function AdminFilesPage() {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const list = useServerFn(listAdminFileRecords);
  const getLinks = useServerFn(getAdminFileLinks);
  const records = useQuery({ queryKey: ["admin-file-records", page], queryFn: () => list({ data: { page } }), retry: false });
  const links = useMutation({ mutationFn: (input: { kind: "enquiry" | "order"; id: string }) => getLinks({ data: input }) });
  const open = (kind: "enquiry" | "order", id: string) => {
    setSelected(`${kind}:${id}`);
    links.reset();
    links.mutate({ kind, id });
  };
  return <main className="container mx-auto px-4 py-10 space-y-6">
    <h1 className="text-3xl font-semibold">Private Customer Files</h1>
    <p className="text-muted-foreground">Only admins can open these files. Links expire after five minutes; reopen the record for fresh links.</p>
    <Link to="/admin/quotes">Corporate quote artwork</Link>
    {records.isPending && <p>Loading files...</p>}
    {records.isError && <div role="alert"><p>Sign in with an admin account to view customer files.</p><Link to="/auth" search={{ redirect: "/admin/files" }}>Admin sign in</Link></div>}
    {records.data && <>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Enquiries</h2>
        {!records.data.enquiries.length && <p>No enquiries found.</p>}
        {records.data.enquiries.map((r) => <div key={r.id} className="border border-border rounded-lg p-4 flex flex-wrap gap-3 items-center justify-between">
          <div><p>{r.name} · {r.company || r.product_name}</p><p className="text-sm text-muted-foreground">{r.id} · {r.status}</p></div>
          <Button onClick={() => open("enquiry", r.id)}>Open enquiry files</Button>
        </div>)}
      </section>
      <section className="space-y-3"><h2 className="text-xl font-semibold">Paid orders</h2>
        {!records.data.orders.length && <p>No paid-order records found.</p>}
        {records.data.orders.map((r) => <div key={r.shopify_order_id} className="border border-border rounded-lg p-4 flex flex-wrap gap-3 items-center justify-between">
          <p>Order {r.shopify_order_number} · {r.status}</p><Button onClick={() => open("order", r.shopify_order_id)}>Open order files</Button>
        </div>)}
      </section>
      <div className="flex gap-3"><Button disabled={page === 0} onClick={() => { setPage(page - 1); setSelected(null); links.reset(); }}>Previous</Button><Button disabled={records.data.enquiries.length < 25 && records.data.orders.length < 25} onClick={() => { setPage(page + 1); setSelected(null); links.reset(); }}>Next</Button></div>
    </>}
    {selected && <section className="border border-border rounded-lg p-4 space-y-3" aria-label="Selected record files">
      {links.isPending && <p>Opening files...</p>}
      {links.isError && <p role="alert">Unable to open these files. Check your admin sign-in and try again.</p>}
      {links.data?.length === 0 && <p>No files are available for this record.</p>}
      {links.data?.map((file) => <a className="block underline" href={file.url} key={file.url} target="_blank" rel="noreferrer">{file.name}</a>)}
    </section>}
  </main>;
}
