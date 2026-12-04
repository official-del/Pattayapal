import { useState, useEffect, useContext } from 'react';
import { motion } from 'framer-motion';
import { FiCalendar, FiLock, FiUnlock, FiDollarSign, FiUser, FiBriefcase, FiSave } from 'react-icons/fi';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { calendarAPI } from '../../utils/api';
import { AuthContext } from '../../context/AuthContext';
import { toast } from 'react-hot-toast';
import PremiumLoader from '../../components/PremiumLoader';
import { toLocalIsoStr } from '../../utils/timeUtils';
import '../../css/MyCalendar.css';

const STATUS_LABELS = {
  pending: { label: 'รอตอบรับ', color: '#fbca1f' },
  accepted: { label: 'กำลังทำงาน', color: '#22d3ee' },
  completed: { label: 'เสร็จสิ้น', color: '#4ade80' },
  cancelled: { label: 'ยกเลิก', color: '#f87171' },
};

function MyCalendar() {
  const { user } = useContext(AuthContext);
  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [localBusyDates, setLocalBusyDates] = useState([]);

  useEffect(() => {
    fetchCalendar();
  }, []);

  const fetchCalendar = async () => {
    setLoading(true);
    try {
      const data = await calendarAPI.getMyCalendar();
      setCalendarData(data);
      setLocalBusyDates(data.busyDates || []);
    } catch (err) {
      toast.error('โหลดปฏิทินไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  // วันที่มีงานจากคิวงาน (ล็อกอัตโนมัติ)
  const jobDates = calendarData?.jobs?.map(j => j.workDate).filter(Boolean) || [];

  const toggleBusyDate = (date) => {
    const dateStr = toLocalIsoStr(date);

    // ไม่สามารถเปลี่ยนวันที่มีงานอยู่แล้ว
    if (jobDates.includes(dateStr)) {
      toast.error('วันนี้มีงานจ้างอยู่แล้ว ไม่สามารถปลดล็อกได้');
      return;
    }

    setLocalBusyDates(prev =>
      prev.includes(dateStr)
        ? prev.filter(d => d !== dateStr)   // ปลดล็อก
        : [...prev, dateStr]                  // ล็อก
    );
  };

  const saveBusyDates = async () => {
    setSaving(true);
    try {
      await calendarAPI.updateBusyDates(localBusyDates);
      toast.success('บันทึกวันว่างสำเร็จ!');
      fetchCalendar();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  // Jobs ของวันที่เลือก
  const selectedDateStr = selectedDate ? toLocalIsoStr(selectedDate) : null;
  const jobsOnSelectedDate = selectedDateStr
    ? (calendarData?.jobs || []).filter(j => j.workDate === selectedDateStr)
    : [];

  if (loading) {
    return <PremiumLoader fullScreen={false} text="Loading Calendar..." subtext="Syncing your availability..." />;
  }

  return (
    <div className="my-calendar-page">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="my-calendar-container"
      >
        <header className="cal-header">
          <div className="cal-header-copy">
            <span className="cal-kicker"><FiCalendar size={12} /> ปฏิทินงาน</span>
            <h1>ตารางคิวของฉัน</h1>
            <p>จัดการวันรับงานและตรวจสอบรายละเอียดคิวงานทั้งหมด</p>
          </div>
          <button
            type="button"
            className="cal-save-btn"
            onClick={saveBusyDates}
            disabled={saving}
          >
            <FiSave size={14} />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกตารางงาน'}</span>
          </button>
        </header>

        <div className="cal-stats">
          <div className="cal-stat-card">
            <div className="cal-stat-icon"><FiBriefcase size={15} /></div>
            <div className="cal-stat-copy">
              <span>{(calendarData?.jobs || []).filter(j => j.status === 'accepted' || j.status === 'pending').length}</span>
              <small>งานที่รอ/ทำอยู่</small>
            </div>
          </div>
          <div className="cal-stat-card">
            <div className="cal-stat-icon"><FiLock size={15} /></div>
            <div className="cal-stat-copy">
              <span>{localBusyDates.length - jobDates.filter(d => localBusyDates.includes(d)).length}</span>
              <small>วันล็อกส่วนตัว</small>
            </div>
          </div>
          <div className="cal-stat-card">
            <div className="cal-stat-icon"><FiDollarSign size={15} /></div>
            <div className="cal-stat-copy">
              <span>{(calendarData?.jobs || []).filter(j => j.status !== 'cancelled').reduce((sum, j) => sum + (j.budget || 0), 0).toLocaleString()}</span>
              <small>มูลค่างานรวม (Coins)</small>
            </div>
          </div>
        </div>

        <div className="cal-layout">
          <div className="cal-picker-section">
            <div className="cal-legend">
              <span className="legend-item"><span className="dot dot-job" /> มีงาน (ถูกจ้าง)</span>
              <span className="legend-item"><span className="dot dot-blocked" /> ล็อกส่วนตัว</span>
              <span className="legend-item"><span className="dot dot-selected" /> วันที่เลือก</span>
            </div>
            <DatePicker
              selected={selectedDate}
              onChange={(date) => setSelectedDate(date)}
              minDate={new Date()}
              excludeDates={[]}
              dayClassName={(date) => {
                const dateStr = toLocalIsoStr(date);
                if (jobDates.includes(dateStr)) return 'cal-day-job';
                if (localBusyDates.includes(dateStr)) return 'cal-day-blocked';
                return undefined;
              }}
              renderDayContents={(day, date) => {
                const dateStr = toLocalIsoStr(date);
                const hasJob = jobDates.includes(dateStr);
                const isBlocked = localBusyDates.includes(dateStr);
                return (
                  <span className="cal-day-inner">
                    {day}
                    {hasJob && <span className="cal-dot-job" title="มีงาน" />}
                    {isBlocked && !hasJob && <FiLock size={8} className="cal-lock-icon" />}
                  </span>
                );
              }}
              inline
            />
            <div className="cal-tip">
              คลิกวันที่ในปฏิทินเพื่อดูรายละเอียด หรือล็อก/ปลดล็อกวันหยุดส่วนตัว
            </div>
          </div>

          <div className="cal-jobs-section">
            {selectedDate ? (
              <>
                <div className="cal-day-header">
                  <h3 className="cal-day-title">
                    <FiCalendar size={14} />
                    <span>{selectedDate.toLocaleDateString('th-TH', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
                  </h3>

                  {!jobDates.includes(selectedDateStr) && (
                    <button
                      type="button"
                      className={`cal-lock-btn ${localBusyDates.includes(selectedDateStr) ? 'is-locked' : ''}`}
                      onClick={() => toggleBusyDate(selectedDate)}
                    >
                      {localBusyDates.includes(selectedDateStr) ? <><FiUnlock size={13} /> ปลดล็อกวันนี้</> : <><FiLock size={13} /> ล็อกวันนี้</>}
                    </button>
                  )}
                </div>

                {jobsOnSelectedDate.length === 0 ? (
                  <div className="cal-empty-day">
                    {localBusyDates.includes(selectedDateStr) ? (
                      <>
                        <FiLock size={20} />
                        <p>ล็อกวันนี้ไว้แล้ว ไม่รับงานใหม่</p>
                        <small>กดปุ่มปลดล็อกด้านบนหากต้องการเปิดรับงาน</small>
                      </>
                    ) : (
                      <>
                        <FiCalendar size={20} />
                        <p>ว่างทั้งวัน ยังไม่มีงาน</p>
                        <small>กดล็อกวันนี้หากไม่สะดวกทำงาน</small>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="cal-job-list">
                    {jobsOnSelectedDate.map((job) => {
                      const status = STATUS_LABELS[job.status] || STATUS_LABELS.pending;
                      return (
                        <motion.div
                          key={job._id}
                          className="cal-job-card"
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                        >
                          <div className="cal-job-card-top">
                            <div className="cal-job-status" style={{ background: `${status.color}22`, color: status.color, borderColor: `${status.color}55` }}>
                              {status.label}
                            </div>
                          </div>
                          <h4>{job.title}</h4>
                          <div className="cal-job-meta">
                            <span><FiUser size={12} /> {job.employer?.name || 'ผู้ว่าจ้าง'}</span>
                            <span><FiDollarSign size={12} /> {job.budget?.toLocaleString()} Coins</span>
                          </div>
                          {job.description && (
                            <p className="cal-job-desc">{job.description.slice(0, 120)}{job.description.length > 120 ? '...' : ''}</p>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="cal-no-selection">
                <FiCalendar size={24} />
                <p>เลือกวันในปฏิทินเพื่อดูรายละเอียดงาน</p>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default MyCalendar;
