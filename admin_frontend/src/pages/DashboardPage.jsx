import React, { useEffect, useState } from "react";

export default function DashboardPage() {
  const API = "http://localhost:8000";

  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [weekly, setWeekly] = useState([]);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    try {
      const statsRes = await fetch(`${API}/dashboard/stats`).then(r => r.json());
      const weeklyRes = await fetch(`${API}/dashboard/weekly`).then(r => r.json());
      const activityRes = await fetch(`${API}/dashboard/activity`).then(r => r.json());

      if (statsRes.status === "success") {
        setStats(statsRes);
      }

      if (weeklyRes.status === "success") {
        setWeekly(weeklyRes.weeklyActivity);
      }

      if (activityRes.status === "success") {
        setActivities(activityRes.activities);
      }
    } catch (err) {
      console.error("Dashboard failed:", err);
    }
  }

  const Icon = () => (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="white"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M13 2 L3 14 H12 L11 22 L21 10 H12 Z" />
    </svg>
  );

  const ActivityItem = ({ item }) => {
    const date = new Date(item.timestamp);
    return (
      <div className="flex items-start gap-3 px-4 py-3 border-b border-gray-200 bg-white
                      dark:bg-[#1b1b20] dark:border-gray-700">
        <div className="mt-1 w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center">
          <Icon />
        </div>

        <div className="flex-grow">
          <p className="font-medium text-gray-900 dark:text-gray-100">
            {item.action?.replace(/_/g, " ")}
          </p>

          {item.meta?.filename && (
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              {item.meta.filename}
            </p>
          )}

          <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">
            {date.toLocaleDateString()} — {date.toLocaleTimeString()}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 text-black bg-white min-h-screen
                    dark:bg-[#0f0f13] dark:text-white">
      <h1 className="text-3xl font-bold mb-6 text-black dark:text-white">
        Dashboard
      </h1>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="p-4 rounded-xl bg-white border shadow-sm
                          dark:bg-[#1b1b20] dark:border-gray-700">
            <h4 className="text-gray-600 dark:text-gray-400 text-sm">
              Total Documents
            </h4>
            <p className="text-2xl font-semibold text-gray-900 dark:text-white">
              {stats.total_documents}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border shadow-sm
                          dark:bg-[#1b1b20] dark:border-gray-700">
            <h4 className="text-gray-600 dark:text-gray-400 text-sm">
              Embedded Documents
            </h4>
            <p className="text-2xl font-semibold text-gray-900 dark:text-white">
              {stats.embedded_documents}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border shadow-sm
                          dark:bg-[#1b1b20] dark:border-gray-700">
            <h4 className="text-gray-600 dark:text-gray-400 text-sm">
              Pending
            </h4>
            <p className="text-2xl font-semibold text-gray-900 dark:text-white">
              {stats.pending_documents}
            </p>
          </div>
        </div>
      )}

      <div className="mt-10">
        <h2 className="text-xl font-semibold mb-4 text-black dark:text-white">
          Recent Activity
        </h2>

        <div className="bg-white rounded-xl border shadow-sm
                        dark:bg-[#1b1b20] dark:border-gray-700">
          {activities.length === 0 ? (
            <p className="p-4 text-gray-500 dark:text-gray-400">
              No activity yet…
            </p>
          ) : (
            activities.map((item) => (
              <ActivityItem key={item.id} item={item} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
