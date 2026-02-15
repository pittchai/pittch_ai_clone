import DashboardLayout from "@/components/DashboardLayout";
import { InvoiceTab } from "@/components/millie/InvoiceTab";

const Invoices = () => {
  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">Invoices</h1>
          <p className="text-sm sm:text-base text-gray-600">Generate professional invoices and payment reminders</p>
        </div>
        <InvoiceTab />
      </div>
    </DashboardLayout>
  );
};

export default Invoices;
