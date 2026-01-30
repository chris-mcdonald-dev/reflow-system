import React, { Dispatch, FC, SetStateAction, useEffect, useState } from 'react'
import ReactCalendarTimeline, { TimelineHeaders, SidebarHeader, DateHeader } from 'react-calendar-timeline'
import 'react-calendar-timeline/style.css'
import moment, { min } from 'moment'
import { WorkCenter, WorkOrder } from '../types'

interface TimelineProps {
  workCenters: WorkCenter[]
  workOrders: WorkOrder[]
  title: string
  timelineLength?: Date[] | null
  setTimelineLength?: Dispatch<SetStateAction<Date[] | null>>
}

export default function Timeline({ workCenters, workOrders, title, timelineLength, setTimelineLength }: TimelineProps) {
  const [defaultTimeStart, setDefaultTimeStart] = useState<Date | null>(null)
  const [defaultTimeEnd, setDefaultTimeEnd] = useState<Date | null>(null)
  const [items, setItems] = useState<any[]>([])
  const [groups, setGroups] = useState<any[]>([])

  const calculateTimeline = () => {
    // Only show first 500 work orders
    const visibleOrders = workOrders.slice(0, 500)

    // Transform to groups (like docs example)
    const transformedGroups = workCenters.map((wc) => ({
      id: wc.docId,
      title: wc.data.name,
    }))

    // Transform to items (like docs example)
    const transformedItems = visibleOrders.map((wo) => {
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
    const allStartTimes = transformedItems.map((item) => item.start_time)
    const allEndTimes = transformedItems.map((item) => item.end_time)
    const minTime = moment.min(allStartTimes.map((t) => moment(t)))
    const maxTime = moment.max(allEndTimes.map((t) => moment(t)))

    const newDefaultTimeStart = timelineLength?.[0] || minTime.clone().add(-1, 'hour').toDate()
    const newDefaultTimeEnd = timelineLength?.[1] || maxTime.clone().add(1, 'hour').toDate()
    setDefaultTimeStart(newDefaultTimeStart)
    setDefaultTimeEnd(newDefaultTimeEnd)

    setItems(transformedItems)
    setGroups(transformedGroups)
    console.log({
      timelineLength: [timelineLength?.[0], timelineLength?.[1]],
      minTime: minTime.toDate(),
      maxTime: maxTime.toDate(),
      newDefaultTimeStart,
      newDefaultTimeEnd,
      items: transformedItems.map((i) => ({ ...i, start_time: new Date(i.start_time), end_time: new Date(i.end_time) })),
    })
    if (timelineLength) return
    setTimelineLength?.([newDefaultTimeStart, newDefaultTimeEnd])
  }

  useEffect(calculateTimeline, [timelineLength, setTimelineLength, workCenters, workOrders])

  if (workOrders.length === 0 || items.length === 0) return <div>No data</div>
  if (!defaultTimeStart || !defaultTimeEnd) return <div>Loading timeline...</div>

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
