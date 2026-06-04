import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

import { initDb } from "./db";
import { getServerUrl, runSync } from "./sync";

const BACKGROUND_SYNC_TASK = "tb-dss-background-sync";

TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  try {
    await initDb();
    const serverUrl = (await getServerUrl()).trim();
    if (!serverUrl) {
      return BackgroundTask.BackgroundTaskResult.Success;
    }
    const result = await runSync();
    if (!result.ok) {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundSync() {
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
    return false;
  }

  try {
    const tasks = await TaskManager.getRegisteredTasksAsync();
    for (const task of tasks) {
      if (task.taskName !== BACKGROUND_SYNC_TASK) {
        await TaskManager.unregisterTaskAsync(task.taskName);
      }
    }
  } catch {
    // Ignore errors during cleanup
  }

  const isRegistered = await TaskManager.isTaskRegisteredAsync(
    BACKGROUND_SYNC_TASK
  );
  if (!isRegistered) {
    await BackgroundTask.registerTaskAsync(BACKGROUND_SYNC_TASK, {
      minimumInterval: 15,
    });
  }

  return true;
}
