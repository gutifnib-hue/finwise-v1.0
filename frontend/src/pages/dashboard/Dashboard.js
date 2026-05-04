import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Wallet, TrendingUp, TrendingDown, PiggyBank, ArrowUp, ArrowDown } from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();

  const stats = [
    { title: 'Total Income', amount: '0 ETB', icon: TrendingUp, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-500/10', change: '+0%' },
    { title: 'Total Expenses', amount: '0 ETB', icon: TrendingDown, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-500/10', change: '+0%' },
    { title: 'Net Savings', amount: '0 ETB', icon: PiggyBank, color: 'text-primary-500', bg: 'bg-primary-50 dark:bg-primary-500/10', change: '0%' },
    { title: 'Savings Rate', amount: '0%', icon: Wallet, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-500/10', change: '0%' },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="finwise-card p-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
          Welcome back, {user?.full_name?.split(' ')[0]}! 👋
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Here's your financial overview
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <div key={index} className="finwise-card p-6 hover:scale-105 transition-transform duration-200">
            <div className="flex items-center justify-between">
              <div className={`p-3 rounded-xl ${stat.bg}`}>
                <stat.icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <div className="flex items-center gap-1 text-sm">
                {stat.change.startsWith('+') ? (
                  <ArrowUp size={14} className="text-green-500" />
                ) : (
                  <ArrowDown size={14} className="text-red-500" />
                )}
                <span className={stat.change.startsWith('+') ? 'text-green-500' : 'text-red-500'}>
                  {stat.change}
                </span>
              </div>
            </div>
            <h3 className="text-2xl font-bold mt-4">{stat.amount}</h3>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">{stat.title}</p>
          </div>
        ))}
      </div>

      {/* Charts Section Placeholder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="finwise-card p-6">
          <h3 className="font-semibold mb-4">Income vs Expenses</h3>
          <div className="h-64 flex items-center justify-center text-gray-500">
            Chart will appear here
          </div>
        </div>
        <div className="finwise-card p-6">
          <h3 className="font-semibold mb-4">Spending by Category</h3>
          <div className="h-64 flex items-center justify-center text-gray-500">
            Chart will appear here
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="finwise-card p-6">
        <h3 className="font-semibold mb-4">Recent Activity</h3>
        <div className="space-y-3">
          <p className="text-gray-500 text-center py-8">No transactions yet</p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;