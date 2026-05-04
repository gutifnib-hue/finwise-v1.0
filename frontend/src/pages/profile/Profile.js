import React from 'react';
import { User, Mail, Calendar } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const Profile = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Profile</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="finwise-card p-6 lg:col-span-1">
          <div className="text-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-r from-primary-500 to-primary-600 flex items-center justify-center text-white text-3xl font-bold mx-auto shadow-lg">
              {user?.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <h2 className="text-xl font-bold mt-4">{user?.full_name}</h2>
            <p className="text-gray-500 dark:text-gray-400">{user?.email}</p>
            {user?.is_admin && (
              <span className="inline-block mt-2 px-3 py-1 bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 rounded-full text-sm">
                Administrator
              </span>
            )}
          </div>
        </div>
        
        <div className="finwise-card p-6 lg:col-span-2">
          <p className="text-gray-500 text-center py-12">Profile settings coming soon...</p>
        </div>
      </div>
    </div>
  );
};

export default Profile;