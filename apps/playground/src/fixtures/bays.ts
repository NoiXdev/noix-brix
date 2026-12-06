import { type RepairJob, repairJobs } from './workshop';

/**
 * The workshop floor as bays, for the listing that groups jobs twice: by bay, then by stage.
 * A bay holds the jobs of the mechanics who work in it. The third bay is the frame jig, which
 * has no job on it today, and it is there on purpose: a group with no rows is a case a table
 * has to draw.
 */
export interface WorkshopBay {
    id: string;
    name: string;
}

export const bays: WorkshopBay[] = [
    { id: 'bay-1', name: 'Bay 1, drivetrain' },
    { id: 'bay-2', name: 'Bay 2, wheels and brakes' },
    { id: 'bay-3', name: 'Bay 3, frame jig' },
];

const bayOfMechanic: Record<string, string> = {
    'Nadia Kraus': 'bay-1',
    'Finn Oduya': 'bay-1',
    'Rike Steinbach': 'bay-2',
};

/** The bay a job is worked in. A mechanic who is not placed works in the first bay. */
export function bayOf(job: RepairJob): string {
    return bayOfMechanic[job.mechanic] ?? 'bay-1';
}

/** The jobs worked in one bay, in fixture order. Empty for a bay nobody works in. */
export function jobsInBay(bayId: string): RepairJob[] {
    return repairJobs.filter((job) => bayOf(job) === bayId);
}
