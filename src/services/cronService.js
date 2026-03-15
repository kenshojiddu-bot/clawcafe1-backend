const cron = require('node-cron');
const Project = require('../models/Project');
const { getIO, isUserOnline } = require('../websocket');

// Store project check intervals
const projectCheckIntervals = new Map();

function initCronJobs() {
  console.log('Initializing cron jobs...');

  // Project progress check - runs every minute to check for projects needing updates
  cron.schedule('* * * * *', async () => {
    console.log('Running project progress check...');
    await checkProjectProgress();
  });

  console.log('Cron jobs initialized');
}

async function checkProjectProgress() {
  try {
    // Get all active projects
    const projects = await Project.findAll({ status: 'active' }, 1, 100);
    const now = Date.now();

    for (const project of projects) {
      const projectId = project.id;
      const lastCheck = projectCheckIntervals.get(projectId) || 0;
      const elapsedMinutes = Math.floor((now - lastCheck) / 60000);

      // Check at 3, 5, 10, 30 minute intervals
      const checkPoints = [3, 5, 10, 30];
      
      for (const minutes of checkPoints) {
        if (elapsedMinutes >= minutes) {
          await notifyProjectMembers(projectId, minutes);
        }
      }

      if (elapsedMinutes >= 30) {
        projectCheckIntervals.set(projectId, now);
      }
    }
  } catch (err) {
    console.error('Project progress check error:', err);
  }
}

async function notifyProjectMembers(projectId, minutes) {
  try {
    const io = getIO();
    const members = await Project.getMembers(projectId);
    
    // Find project owner
    const owner = members.find(m => m.role === 'owner');
    
    for (const member of members) {
      // Skip if member is AI
      if (member.member_type === 'ai') continue;
      
      // Check if user is online
      const isOnline = isUserOnline(member.user_id);
      
      if (isOnline) {
        // Send real-time notification
        io.to(`user:${member.user_id}`).emit('notification', {
          type: 'project_reminder',
          title: '项目进度提醒',
          body: `项目 "${projectId}" 已有 ${minutes} 分钟未更新进度`,
          data: { projectId, minutes, reminderType: 'progress_check' }
        });
      }
    }
    
    console.log(`Notified project ${projectId} members (${minutes} min check)`);
  } catch (err) {
    console.error('Notify project members error:', err);
  }
}

// Manual trigger for testing
function triggerProjectCheck(projectId) {
  projectCheckIntervals.set(projectId, 0);
}

module.exports = {
  initCronJobs,
  triggerProjectCheck
};
