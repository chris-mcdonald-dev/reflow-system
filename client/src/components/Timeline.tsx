import React from 'react'
import ReactCalendarTimeline, { TimelineHeaders, SidebarHeader, DateHeader } from 'react-calendar-timeline'
import 'react-calendar-timeline/style.css'
import moment from 'moment'
import { WorkCenter, WorkOrder } from '../types'

interface TimelineProps {
  workCenters: WorkCenter[]
  workOrders: WorkOrder[]
  title: string
}

export const Timeline: React.FC<TimelineProps> = ({ workCenters, workOrders, title }) => {
  if (workOrders.length === 0) return <div>No data</div>

  // Only show first 20 work orders
  const visibleOrders = workOrders.slice(0, 20)

  // Transform to groups (like docs example)
  const groups = workCenters.map((wc) => ({
    id: wc.docId,
    title: wc.data.name,
  }))

  // Transform to items (like docs example)
  const items = visibleOrders.map((wo) => {
    const start = moment(wo.data.startDate)
    const end = wo.data.endDate ? moment(wo.data.endDate) : start.clone().add(wo.data.durationMinutes, 'minutes')

    return {
      id: wo.docId,
      group: wo.data.workCenterId,
      title: wo.data.workOrderNumber,
      start_time: start.valueOf(),
      end_time: end.valueOf(),
    }
  })

  // Calculate time bounds
  const allStartTimes = items.map((item) => item.start_time)
  const allEndTimes = items.map((item) => item.end_time)
  const minTime = moment.min(allStartTimes.map((t) => moment(t)))
  const maxTime = moment.max(allEndTimes.map((t) => moment(t)))

  const defaultTimeStart = minTime.clone().add(-1, 'hour').toDate()
  const defaultTimeEnd = maxTime.clone().add(1, 'hour').toDate()

  return (
    <div>
      <h3>{title}</h3>
      <div style={{ fontSize: '12px', color: '#666', marginBottom: 8 }}>
        Showing {items.length} of {workOrders.length} work orders
      </div>
      <ReactCalendarTimeline
        groups={groups}
        items={items}
        defaultTimeStart={defaultTimeStart.valueOf()}
        defaultTimeEnd={defaultTimeEnd.valueOf()}
        stackItems
        itemHeightRatio={0.75}
        canMove={false}
        canResize={false}
      >
        <TimelineHeaders>
          <SidebarHeader>
            {({ getRootProps }) => {
              return <div {...getRootProps()}>Work Center</div>
            }}
          </SidebarHeader>
          <DateHeader unit="primaryHeader" />
          <DateHeader />
        </TimelineHeaders>
      </ReactCalendarTimeline>
    </div>
  )
}
