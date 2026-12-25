import crypto from 'node:crypto';
import { count, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatMessages,
  linkChecks,
  messageChecks,
  profiles,
  reports,
  safetyTips,
  userActivities,
} from './schema.ts';
import { DEFAULT_SAFETY_TIPS } from './seedData.ts';
import { isInitialAdminEmail } from '../middleware/auth.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Unable to complete database request. Please try again shortly.', {
    cause: error,
  });
}

let seedPromise: Promise<void> | null = null;

export async function ensureSafetyTipsSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        for (const tip of DEFAULT_SAFETY_TIPS) {
          await db
            .insert(safetyTips)
            .values(tip)
            .onConflictDoNothing({ target: safetyTips.slug });
        }
      } catch (error) {
        seedPromise = null;
        console.error('Failed to seed safety tips:', error);
      }
    })();
  }
  return seedPromise;
}

export async function upsertProfile(params: {
  uid: string;
  email: string;
  fullName?: string;
}) {
  try {
    const email = params.email || 'user@cyberrakshak.app';
    const derivedName =
      params.fullName?.trim() || email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Protected User';

    const shouldBeAdmin = isInitialAdminEmail(email);

    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = shouldBeAdmin ? 'admin' : current.role;
      const [updated] = await db
        .update(profiles)
        .set({
          email,
          fullName: current.fullName || derivedName,
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, current.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(profiles)
      .values({
        uid: params.uid,
        email,
        fullName: derivedName,
        role: shouldBeAdmin ? 'admin' : 'user',
        awarenessScore: 45,
        quizzesCompleted: 0,
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    await db.insert(userActivities).values({
      userId: created.id,
      action: 'Account initialized',
      category: 'profile',
      details: 'Joined CyberRakshak Digital Safety Shield.',
    });

    return created;
  } catch (error) {
    wrapDbError('upsertProfile', error);
  }
}

export async function updateProfileInfo(
  userId: number,
  updates: { fullName: string; phone: string },
) {
  try {
    const [updated] = await db
      .update(profiles)
      .set({
        fullName: updates.fullName,
        phone: updates.phone,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, userId))
      .returning();

    await db.insert(userActivities).values({
      userId,
      action: 'Updated profile details',
      category: 'profile',
      details: 'Saved contact information changes.',
    });
    return updated;
  } catch (error) {
    wrapDbError('updateProfileInfo', error);
  }
}

export async function logUserActivity(
  userId: number,
  action: string,
  category: string,
  details: string,
) {
  try {
    await db.insert(userActivities).values({ userId, action, category, details });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
}

export function generateReportCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CR-${year}-${suffix}`;
}

export async function getPublishedSafetyTips() {
  await ensureSafetyTipsSeeded();
  try {
    return await db
      .select()
      .from(safetyTips)
      .where(eq(safetyTips.published, true))
      .orderBy(safetyTips.id);
  } catch (error) {
    wrapDbError('getPublishedSafetyTips', error);
  }
}

export async function getPublicStats() {
  await ensureSafetyTipsSeeded();
  try {
    const [linksTotal] = await db.select({ value: count() }).from(linkChecks);
    const [msgsTotal] = await db.select({ value: count() }).from(messageChecks);
    const [reportsTotal] = await db.select({ value: count() }).from(reports);
    const [tipsTotal] = await db
      .select({ value: count() })
      .from(safetyTips)
      .where(eq(safetyTips.published, true));

    return {
      linkChecks: Number(linksTotal?.value || 0),
      messageChecks: Number(msgsTotal?.value || 0),
      reportsSubmitted: Number(reportsTotal?.value || 0),
      safetyGuides: Number(tipsTotal?.value || 0),
    };
  } catch (error) {
    wrapDbError('getPublicStats', error);
  }
}

export async function getDashboardData(profileId: number) {
  try {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, profileId))
      .limit(1);

    const recentLinks = await db
      .select()
      .from(linkChecks)
      .where(eq(linkChecks.userId, profileId))
      .orderBy(desc(linkChecks.createdAt))
      .limit(8);

    const recentMsgs = await db
      .select()
      .from(messageChecks)
      .where(eq(messageChecks.userId, profileId))
      .orderBy(desc(messageChecks.createdAt))
      .limit(8);

    const recentReports = await db
      .select({
        id: reports.id,
        reportCode: reports.reportCode,
        userId: reports.userId,
        fullName: reports.fullName,
        email: reports.email,
        phone: reports.phone,
        crimeCategory: reports.crimeCategory,
        incidentDescription: reports.incidentDescription,
        incidentDate: reports.incidentDate,
        financialLoss: reports.financialLoss,
        status: reports.status,
        adminNotes: reports.adminNotes,
        evidenceFilename: reports.evidenceFilename,
        evidenceMimeType: reports.evidenceMimeType,
        evidenceSize: reports.evidenceSize,
        createdAt: reports.createdAt,
        updatedAt: reports.updatedAt,
      })
      .from(reports)
      .where(eq(reports.userId, profileId))
      .orderBy(desc(reports.createdAt))
      .limit(10);

    const activities = await db
      .select()
      .from(userActivities)
      .where(eq(userActivities.userId, profileId))
      .orderBy(desc(userActivities.createdAt))
      .limit(12);

    const [linkCountRow] = await db
      .select({ value: count() })
      .from(linkChecks)
      .where(eq(linkChecks.userId, profileId));

    const [msgCountRow] = await db
      .select({ value: count() })
      .from(messageChecks)
      .where(eq(messageChecks.userId, profileId));

    const [repCountRow] = await db
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.userId, profileId));

    const [highRiskLinksRow] = await db
      .select({ value: count() })
      .from(linkChecks)
      .where(sql`${linkChecks.userId} = ${profileId} AND ${linkChecks.riskLevel} = 'High'`);

    const [highRiskMsgsRow] = await db
      .select({ value: count() })
      .from(messageChecks)
      .where(sql`${messageChecks.userId} = ${profileId} AND ${messageChecks.riskLevel} = 'High'`);

    const linkRiskRows = await db
      .select({
        level: linkChecks.riskLevel,
        value: count(),
      })
      .from(linkChecks)
      .where(eq(linkChecks.userId, profileId))
      .groupBy(linkChecks.riskLevel);

    const msgRiskRows = await db
      .select({
        level: messageChecks.riskLevel,
        value: count(),
      })
      .from(messageChecks)
      .where(eq(messageChecks.userId, profileId))
      .groupBy(messageChecks.riskLevel);

    const riskTotals: Record<string, number> = { Low: 0, Medium: 0, High: 0 };
    for (const row of [...linkRiskRows, ...msgRiskRows]) {
      if (row.level in riskTotals) {
        riskTotals[row.level] += Number(row.value || 0);
      }
    }

    const linkChecksCount = Number(linkCountRow?.value || 0);
    const messageChecksCount = Number(msgCountRow?.value || 0);

    return {
      profile,
      stats: {
        totalChecks: linkChecksCount + messageChecksCount,
        linkChecksCount,
        messageChecksCount,
        highRiskCount: Number(highRiskLinksRow?.value || 0) + Number(highRiskMsgsRow?.value || 0),
        reportsCount: Number(repCountRow?.value || 0),
        awarenessScore: profile?.awarenessScore ?? 40,
        quizzesCompleted: profile?.quizzesCompleted ?? 0,
      },
      riskBreakdown: [
        { name: 'Low', count: riskTotals.Low },
        { name: 'Medium', count: riskTotals.Medium },
        { name: 'High', count: riskTotals.High },
      ],
      recentActivities: activities,
      recentLinkChecks: recentLinks,
      recentMessageChecks: recentMsgs,
      recentReports: recentReports.map((r) => ({
        ...r,
        hasEvidence: Boolean(r.evidenceFilename),
      })),
    };
  } catch (error) {
    wrapDbError('getDashboardData', error);
  }
}

export async function getAdminOverview() {
  await ensureSafetyTipsSeeded();
  try {
    const [usersCount] = await db.select({ value: count() }).from(profiles);
    const [reportsCount] = await db.select({ value: count() }).from(reports);
    const [openReportsCount] = await db
      .select({ value: count() })
      .from(reports)
      .where(sql`${reports.status} != 'Resolved'`);
    const [linksCount] = await db.select({ value: count() }).from(linkChecks);
    const [msgsCount] = await db.select({ value: count() }).from(messageChecks);
    const [highRiskLinksCount] = await db
      .select({ value: count() })
      .from(linkChecks)
      .where(eq(linkChecks.riskLevel, 'High'));
    const [tipsCount] = await db.select({ value: count() }).from(safetyTips);

    const catRows = await db
      .select({ category: reports.crimeCategory, value: count() })
      .from(reports)
      .groupBy(reports.crimeCategory);

    const statusRows = await db
      .select({ status: reports.status, value: count() })
      .from(reports)
      .groupBy(reports.status);

    const riskRows = await db
      .select({ level: linkChecks.riskLevel, value: count() })
      .from(linkChecks)
      .groupBy(linkChecks.riskLevel);

    const recentChecks = await db
      .select({ createdAt: linkChecks.createdAt })
      .from(linkChecks)
      .orderBy(desc(linkChecks.createdAt))
      .limit(200);

    const recentReps = await db
      .select({ createdAt: reports.createdAt })
      .from(reports)
      .orderBy(desc(reports.createdAt))
      .limit(200);

    const days: Array<{ date: string; checks: number; reports: number }> = [];
    const map = new Map<string, { checks: number; reports: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const entry = { checks: 0, reports: 0 };
      map.set(key, entry);
      days.push({ date: key.slice(5), checks: 0, reports: 0 });
    }

    for (const c of recentChecks) {
      const key = new Date(c.createdAt).toISOString().slice(0, 10);
      const entry = map.get(key);
      if (entry) entry.checks += 1;
    }
    for (const r of recentReps) {
      const key = new Date(r.createdAt).toISOString().slice(0, 10);
      const entry = map.get(key);
      if (entry) entry.reports += 1;
    }

    const timeline = Array.from(map.entries()).map(([k, v]) => ({
      date: k.slice(5),
      checks: v.checks,
      reports: v.reports,
    }));

    return {
      totals: {
        users: Number(usersCount?.value || 0),
        reports: Number(reportsCount?.value || 0),
        openReports: Number(openReportsCount?.value || 0),
        linkChecks: Number(linksCount?.value || 0),
        messageChecks: Number(msgsCount?.value || 0),
        highRiskLinks: Number(highRiskLinksCount?.value || 0),
        safetyTips: Number(tipsCount?.value || 0),
      },
      reportsByCategory: catRows.map((r) => ({ category: r.category, count: Number(r.value || 0) })),
      reportsByStatus: statusRows.map((r) => ({ status: r.status, count: Number(r.value || 0) })),
      linkRisks: ['Low', 'Medium', 'High'].map((level) => ({
        level,
        count: Number(riskRows.find((r) => r.level === level)?.value || 0),
      })),
      activityTimeline: timeline,
    };
  } catch (error) {
    wrapDbError('getAdminOverview', error);
  }
}

export { chatMessages, linkChecks, messageChecks, profiles, reports, safetyTips, userActivities };
